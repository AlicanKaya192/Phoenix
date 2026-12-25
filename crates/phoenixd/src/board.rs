//! The window's requests about the task boards, and the worktree a card's
//! agent gets.

use crate::service::{CoreService, core_error, error};
use crate::workspace::{BRANCH_FOLDER, Workspace, WorkspaceError, plain_name};
use phoenix_core::{AgentLauncher, BoardFault};
use phoenix_git::{
    BranchProblem, Branches, Worktree, WorktreeError, WorktreePool, head, repository_of,
};
use phoenix_protocol::{
    AgentKind, BoardRefusal, BoardReply, BoardRequest, CardStartPlan, ErrorCode, ResponseBody,
    RpcError,
};
use std::path::{Path, PathBuf};

/// What the branch of a card without a letter in its title is called.
const NAMELESS_CARD: &str = "kart";

/// Where a card's agent would work.
pub struct CardPlace {
    branch: String,
    base: Option<String>,
    folder: Option<PathBuf>,
    problem: Option<BoardRefusal>,
}

/// A project whose cards, and routines, agents can be started from.
pub(crate) struct CardProject {
    pool: WorktreePool,
    branches: Branches,
    /// The branch it is on.
    base: Option<String>,
}

impl CardProject {
    /// Refused unless `folder` is the root of a repository with a commit: such
    /// an agent always gets a worktree of its own.
    pub(crate) fn of(folder: &Path) -> Result<Result<Self, BoardRefusal>, WorkspaceError> {
        let Some(head) = head(folder)? else {
            return Ok(Err(BoardRefusal::NoRepository));
        };
        if !head.has_commit {
            return Ok(Err(BoardRefusal::NoCommit));
        }
        let pool = match WorktreePool::new(folder) {
            Err(WorktreeError::NotARepository { .. }) => {
                return Ok(Err(BoardRefusal::NoRepository));
            }
            pool => pool?,
        };
        Ok(Ok(Self {
            pool,
            branches: Branches::of(folder)?,
            base: head.branch,
        }))
    }

    /// A branch that can be made, named after the card.
    fn branch_for(&self, title: &str) -> String {
        let name = plain_name(title).unwrap_or_else(|| NAMELESS_CARD.to_owned());
        let branch = format!("{BRANCH_FOLDER}/{name}");
        // Windows keeps no file called `con`, whatever folder it is in.
        let branch = match self.branches.problem_of(&branch) {
            Some(BranchProblem::Invalid) => format!("{BRANCH_FOLDER}/{NAMELESS_CARD}-{name}"),
            _ => branch,
        };
        self.free_name(&branch)
    }

    pub(crate) fn free_name(&self, branch: &str) -> String {
        self.branches.free_name(branch)
    }

    /// Opens a worktree on a new branch, from where the project is now.
    pub(crate) fn open(&self, branch: &str) -> Result<Worktree, WorktreeError> {
        let base = self.base.as_deref().unwrap_or("HEAD");
        self.pool.open(branch, base)
    }

    fn problem_of(&self, branch: &str) -> Option<BoardRefusal> {
        self.branches
            .problem_of(branch)
            .map(|problem| match problem {
                BranchProblem::Invalid => BoardRefusal::InvalidBranch,
                BranchProblem::Taken => BoardRefusal::BranchTaken,
            })
    }
}

impl Workspace {
    /// Where an agent started from a card called `title` would work; nothing
    /// is made.
    pub fn place_for_card(
        &self,
        project: &Path,
        title: &str,
        branch: Option<String>,
    ) -> Result<Result<CardPlace, BoardRefusal>, WorkspaceError> {
        let project = match CardProject::of(project)? {
            Ok(project) => project,
            Err(refusal) => return Ok(Err(refusal)),
        };
        let branch = branch.unwrap_or_else(|| project.branch_for(title));
        let problem = project.problem_of(&branch);
        let folder = match problem {
            None => Some(project.pool.folder_for(&branch)?),
            Some(_) => None,
        };
        Ok(Ok(CardPlace {
            branch,
            base: project.base,
            folder,
            problem,
        }))
    }

    /// Opens a worktree on a new branch. A branch that is there already is
    /// refused: work of someone else's would be on it.
    pub fn open_for_card(
        &self,
        project: &Path,
        branch: &str,
    ) -> Result<Result<Worktree, BoardRefusal>, WorkspaceError> {
        let project = match CardProject::of(project)? {
            Ok(project) => project,
            Err(refusal) => return Ok(Err(refusal)),
        };
        if let Some(problem) = project.problem_of(branch) {
            return Ok(Err(problem));
        }
        Ok(Ok(project.open(branch)?))
    }
}

/// Why a request about the board came to nothing.
enum Fault {
    /// The window says so in its own words.
    Refused(BoardRefusal),
    Failed(RpcError),
}

impl From<BoardRefusal> for Fault {
    fn from(refusal: BoardRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<RpcError> for Fault {
    fn from(failure: RpcError) -> Self {
        Self::Failed(failure)
    }
}

impl From<BoardFault> for Fault {
    fn from(fault: BoardFault) -> Self {
        match fault {
            BoardFault::Refused(refusal) => Self::Refused(refusal),
            BoardFault::Store(failure) => Self::Failed(core_error(failure.into())),
        }
    }
}

impl<L: AgentLauncher> CoreService<L> {
    pub(crate) async fn on_board(&self, request: BoardRequest) -> Result<ResponseBody, RpcError> {
        let reply = match self.answer_board(request).await {
            Ok(reply) => reply,
            Err(Fault::Refused(refusal)) => BoardReply::Refused { refusal },
            Err(Fault::Failed(failure)) => return Err(failure),
        };
        Ok(ResponseBody::Board { reply })
    }

    async fn answer_board(&self, request: BoardRequest) -> Result<BoardReply, Fault> {
        let board = self.core.board();
        let cards = match request {
            BoardRequest::Cards { folder } => board
                .cards(repository_of(Path::new(&folder)))
                .map_err(BoardFault::from)?,
            BoardRequest::Add {
                folder,
                lane,
                draft,
            } => board.add(repository_of(Path::new(&folder)), lane, &draft)?,
            BoardRequest::Edit { id, draft } => board.edit(&id, &draft)?,
            BoardRequest::Move { id, lane, before } => {
                board.move_to(&id, lane, before.as_deref())?
            }
            BoardRequest::Remove { id } => board.remove(&id)?,
            BoardRequest::PrepareStart {
                id,
                agent,
                definition_id,
                branch,
            } => {
                let plan = self
                    .prepare_start(&id, agent, definition_id, branch)
                    .await?;
                return Ok(BoardReply::StartPlan { plan });
            }
            BoardRequest::Start {
                id,
                agent,
                model,
                definition_id,
                branch,
            } => {
                return self
                    .start_from_card(&id, agent, model, definition_id, branch)
                    .await;
            }
        };
        Ok(BoardReply::Cards { cards })
    }

    async fn prepare_start(
        &self,
        id: &str,
        agent: AgentKind,
        definition_id: Option<String>,
        branch: Option<String>,
    ) -> Result<CardStartPlan, Fault> {
        let stored = self.core.idle_card(id)?;
        let project = PathBuf::from(stored.project);
        let (at, title) = (project.clone(), stored.card.title);
        let place = self
            .in_workspace(move |work| work.place_for_card(&at, &title, branch))
            .await??;
        let folder = place.folder.as_deref().unwrap_or(&project);
        let access = self
            .core
            .start_access(agent, definition_id.as_deref(), folder);
        Ok(CardStartPlan {
            branch: place.branch,
            base: place.base,
            folder: place
                .folder
                .map_or_else(String::new, |folder| folder.display().to_string()),
            problem: place.problem,
            access,
        })
    }

    /// Everything that can refuse a session refuses this one too: it is
    /// started by the core like any other.
    async fn start_from_card(
        &self,
        id: &str,
        agent: AgentKind,
        model: Option<String>,
        definition_id: Option<String>,
        branch: String,
    ) -> Result<BoardReply, Fault> {
        if agent == AgentKind::Local {
            let no_tools = "a local model has no tools to work on a card with";
            return Err(error(ErrorCode::InvalidRequest, no_tools).into());
        }
        let start = self.core.reserve_card(id)?;
        let (project, wanted) = (start.project(), branch.clone());
        let worktree = self
            .in_workspace(move |work| work.open_for_card(&project, &wanted))
            .await??;
        let folder = worktree.path.clone();
        let started = self
            .core
            .start_card(&start, agent, model, definition_id, folder, &branch)
            .await;
        if started.is_err() {
            self.take_back(worktree).await;
        }
        let session_id = started.map_err(core_error)?;
        let cards = self.core.board().cards(&start.project());
        let cards = cards.map_err(BoardFault::from)?;
        Ok(BoardReply::Started { session_id, cards })
    }
}
