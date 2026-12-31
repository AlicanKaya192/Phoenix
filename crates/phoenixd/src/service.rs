//! The requests of admitted connections, answered by the session manager.

use crate::api::ApiDoor;
use crate::audit::{AuditSources, audit};
use crate::computer::Computer;
use crate::gate::Role;
use crate::phones::{PhoneDoor, PhonePlace};
use crate::server::Service;
use crate::web_page::{WebDoor, tab};
use crate::webhook::WebhookDoor;
use crate::workspace::{Workspace, WorkspaceError, worktree_info};
use phoenix_adapter_claude::{ClaudeHistory, HistoryError};
use phoenix_core::{
    AgentLauncher, AppDraft, Backups, Core, CoreError, DoorError, DraftError, Library, MarkChange,
    NewSession, Picked, Start, SuggestionError, VaultDoor, guideline_candidates, obsidian_vaults,
};
use phoenix_git::{Worktree, repository_of};
use phoenix_protocol::{
    AgentKind, BackupRestore, CheckpointRestore, ErrorCode, Event, EventKind, NoteAnswer,
    PROTOCOL_VERSION, Request, ResponseBody, RoutingInput, RpcError, SearchResult, SessionChoices,
    VaultSettings, WebPageRequest, WorktreeRemoval,
};
use phoenix_store::{MASK, SearchWords, StoreError, mask_json, mask_secrets};
use phoenix_vault::{CarryError, VaultError};
use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock, Weak};
use tokio::sync::broadcast;

const SHORT_ID_BYTES: usize = 3;
/// More notes than anyone reads through; the next word narrows it down.
const VAULT_HITS: usize = 100;

pub struct CoreService<L: AgentLauncher> {
    pub(crate) core: Arc<Core<L>>,
    claude_history: Arc<ClaudeHistory>,
    computer: Arc<Computer>,
    workspace: Arc<Workspace>,
    audit_sources: Option<AuditSources>,
    library: Option<Arc<Library>>,
    obsidian_list: Option<PathBuf>,
    program_folder: Option<PathBuf>,
    backups: Option<Arc<Backups>>,
    api: Option<ApiDoor<L>>,
    webhook: Option<WebhookDoor<L>>,
    web_page: Option<WebDoor<L>>,
    phones: Option<PhoneDoor<L>>,
    /// For the tabs, which ask this service by a door it holds itself.
    itself: OnceLock<Weak<Self>>,
}

impl<L: AgentLauncher> CoreService<L> {
    pub fn new(
        core: Arc<Core<L>>,
        claude_history: ClaudeHistory,
        workspace: Arc<Workspace>,
    ) -> Self {
        Self {
            core,
            claude_history: Arc::new(claude_history),
            computer: Arc::default(),
            workspace,
            audit_sources: None,
            library: None,
            obsidian_list: None,
            program_folder: None,
            backups: None,
            api: None,
            webhook: None,
            web_page: None,
            phones: None,
            itself: OnceLock::new(),
        }
    }

    /// Lets the window look through the user's commands and skills.
    pub fn with_library(self, library: Library) -> Self {
        Self {
            library: Some(Arc::new(library)),
            ..self
        }
    }

    /// An update replaces the program's folder, so no notes may be in it.
    pub fn keeping_notes_out_of(self, program_folder: PathBuf) -> Self {
        Self {
            program_folder: Some(program_folder),
            ..self
        }
    }

    /// Lets the window find the vaults Obsidian keeps in this list.
    pub fn with_obsidian(self, list: Option<PathBuf>) -> Self {
        Self {
            obsidian_list: list,
            ..self
        }
    }

    /// Lets the user open the webhook at the first of `ports` that is free,
    /// and opens it now if it was left open.
    pub async fn with_webhook(self, ports: &[u16]) -> Self {
        let webhook = WebhookDoor::new(Arc::clone(&self.core), ports.to_vec());
        webhook.settle().await;
        Self {
            webhook: Some(webhook),
            ..self
        }
    }

    /// Lets the user open Phoenix in their browser at the first of `ports`
    /// that is free; the page's files are in `folder`. The door opens with
    /// [`Self::open_web_page`].
    pub fn with_web_page(self, ports: &[u16], folder: PathBuf) -> Self {
        let door = WebDoor::new(Arc::clone(&self.core), ports.to_vec(), folder);
        Self {
            web_page: Some(door),
            ..self
        }
    }

    /// Lets the user's phones call at `place`, and opens the line now if it
    /// was left open. `name` is what a paired phone calls this computer.
    pub async fn with_phones(self, place: PhonePlace, name: String) -> Self {
        let door = PhoneDoor::new(Arc::clone(&self.core), place, name);
        door.settle().await;
        Self {
            phones: Some(door),
            ..self
        }
    }

    /// For the end of the process.
    pub async fn hang_up_on_phones(&self) {
        if let Some(door) = &self.phones {
            door.close().await;
        }
    }

    /// Opens it now if it was left open. A tab asks this service, so it has
    /// to be where it stays.
    pub async fn open_web_page(self: &Arc<Self>) {
        let itself = self.itself.get_or_init(|| Arc::downgrade(self));
        if let Some(door) = &self.web_page {
            door.settle(itself).await;
        }
    }

    async fn on_web_page(&self, request: WebPageRequest) -> Result<ResponseBody, RpcError> {
        let (Some(door), Some(itself)) = (&self.web_page, self.itself.get()) else {
            return Err(forbidden());
        };
        door.on_request(request, itself)
            .await
            .map(|reply| ResponseBody::WebPage { reply })
            .map_err(|failure| core_error(failure.into()))
    }

    pub(crate) fn webhook(&self) -> Option<&WebhookDoor<L>> {
        self.webhook.as_ref()
    }

    /// Lets the user open the local API at the first of `ports` that is free,
    /// and opens it now if it was left open.
    pub async fn with_local_api(self, ports: &[u16]) -> Self {
        let api = ApiDoor::new(Arc::clone(&self.core), ports.to_vec());
        api.settle().await;
        Self {
            api: Some(api),
            ..self
        }
    }

    /// Lets the window make backups and restore them.
    pub fn with_backups(self, backups: Backups) -> Self {
        Self {
            backups: Some(Arc::new(backups)),
            ..self
        }
    }

    /// Tells the security audit where to look beside the settings.
    pub fn auditing(self, sources: AuditSources) -> Self {
        Self {
            audit_sources: Some(sources),
            ..self
        }
    }
}

impl<L: AgentLauncher> Service for CoreService<L> {
    async fn call(&self, role: Role, request: Request) -> Result<ResponseBody, RpcError> {
        match (role, request) {
            // The helper's token is readable by the agent's own tools, so it
            // may only ask: for a decision, for a secret the user types, for
            // their yes to a plan, or for the start of a server its session was
            // given.
            (
                Role::Broker,
                Request::AskPermission {
                    agent_session_id,
                    tool_use_id,
                    tool,
                    input,
                },
            ) => {
                let answer = self
                    .core
                    .ask_permission(agent_session_id.as_deref(), tool_use_id, &tool, &input)
                    .await;
                Ok(ResponseBody::PermissionDecision {
                    allow: answer.allow,
                    message: answer.message,
                    updated_input: answer.updated_input,
                })
            }
            (
                Role::Broker,
                Request::RunWithSecret {
                    session_id,
                    command,
                    names,
                },
            ) => {
                let run = self
                    .core
                    .run_with_secret(&session_id, &command, &names)
                    .await;
                Ok(ResponseBody::SecretCommand {
                    ran: run.ran,
                    output: run.output,
                })
            }
            (Role::Broker, Request::UseVault { key, tool, input }) => {
                let answer = self.core.use_vault(&key, tool, &input).await;
                Ok(ResponseBody::VaultAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (
                Role::Broker,
                Request::ShowApp {
                    session_id,
                    title,
                    html,
                    height,
                },
            ) => {
                let draft = AppDraft {
                    title,
                    html,
                    height,
                };
                let answer = self.core.show_app(&session_id, draft).await;
                Ok(ResponseBody::AppAnswer {
                    shown: answer.shown,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UseMemory { key, tool, input }) => {
                let answer = self.core.use_memory(&key, tool, &input).await;
                Ok(ResponseBody::MemoryAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UseRoom { key, tool, input }) => {
                let answer = self.core.use_room(&key, tool, &input).await;
                Ok(ResponseBody::RoomAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UseComputer { key, input }) => {
                let answer = self.core.use_computer(&key, &input).await;
                Ok(ResponseBody::ComputerAnswer {
                    done: answer.done,
                    text: answer.text,
                    picture: answer.picture,
                })
            }
            (Role::Broker, Request::UseBrowser { key, input }) => {
                let answer = self.core.use_browser(&key, &input).await;
                Ok(ResponseBody::BrowserAnswer {
                    done: answer.done,
                    text: answer.text,
                    picture: answer.picture,
                })
            }
            (Role::Broker, Request::UsePlan { key, tool, input }) => {
                let reply = self.core.use_plan(&key, tool, &input).await;
                Ok(ResponseBody::PlanAnswer {
                    done: reply.done,
                    text: reply.text,
                })
            }
            (Role::Broker, Request::ProposeSettings { key, input }) => {
                let reply = self.core.propose_settings(&key, &input);
                Ok(ResponseBody::SettingsProposed {
                    shown: reply.shown,
                    text: reply.text,
                })
            }
            (Role::Broker, Request::UseSkill { key, input }) => {
                let answer = self.core.use_skill(&key, &input).await;
                Ok(ResponseBody::SkillAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UsePhone { key, input }) => {
                let answer = self.core.use_phone(&key, &input).await;
                Ok(ResponseBody::PhoneAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::Weather { key, input }) => {
                let answer = self.core.weather(&key, &input).await;
                Ok(ResponseBody::WeatherAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UseThread { key, tool, input }) => {
                let answer = self.core.use_thread(&key, tool, &input).await;
                Ok(ResponseBody::ThreadAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::UseDocument { key, tool, input }) => {
                let answer = self.core.use_document(&key, tool, &input);
                Ok(ResponseBody::DocumentAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::SuggestSkill { key, input }) => {
                let answer = self.core.suggest_skill(&key, &input).await;
                Ok(ResponseBody::SkillAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::SuggestAgent { key, input }) => {
                let answer = self.core.suggest_agent(&key, &input).await;
                Ok(ResponseBody::SkillAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            (Role::Broker, Request::SuggestSkillsFrom { key, input }) => {
                let answer = self.core.suggest_skills_from(&key, &input).await;
                Ok(ResponseBody::SkillAnswer {
                    done: answer.done,
                    text: answer.text,
                })
            }
            // Only for the helper that stands in for a server: the window
            // is never told a value.
            (Role::Broker, Request::StartMcpServer { session_id, name }) => self
                .core
                .mcp()
                .launch_for(&session_id, &name)
                .map(|launch| ResponseBody::McpLaunch { launch })
                .ok_or_else(server_not_given),
            (
                Role::Broker,
                Request::RelayToMcpServer {
                    session_id,
                    name,
                    message,
                },
            ) => self
                .core
                .mcp()
                .relay(&session_id, &name, message)
                .await
                .map(|messages| ResponseBody::McpRelayed { messages })
                .ok_or_else(server_not_given),
            (Role::Broker, Request::McpHeaders { session_id, name }) => self
                .core
                .mcp()
                .headers_for(&session_id, &name)
                .map(|headers| ResponseBody::McpHeaders { headers })
                .ok_or_else(server_not_given),
            (Role::Broker, _) => Err(forbidden()),
            (Role::Client, request) => self.call_from_window(request).await,
            (Role::Tab, request) => {
                let decides = self.core.web_page().decides();
                if tab::reads_or_writes(&request)
                    || (decides && !tab::is_the_windows_alone(&request))
                {
                    self.call_from_window(request).await
                } else {
                    Err(forbidden())
                }
            }
        }
    }

    fn events(&self) -> broadcast::Receiver<Event> {
        self.core.subscribe()
    }
}

impl<L: AgentLauncher> CoreService<L> {
    async fn call_from_window(&self, request: Request) -> Result<ResponseBody, RpcError> {
        match request {
            Request::Hello { protocol_version } if protocol_version == PROTOCOL_VERSION => {
                Ok(ResponseBody::Hello {
                    protocol_version: PROTOCOL_VERSION,
                })
            }
            Request::Hello { .. } => Err(error(
                ErrorCode::UnsupportedProtocol,
                "the window and the core are different versions",
            )),
            Request::StartSession {
                cwd,
                prompt,
                agent,
                model,
                effort,
                definition_id,
                routing,
                choices,
            } => {
                let new = NewSession {
                    agent,
                    cwd: PathBuf::from(cwd),
                    prompt,
                    model,
                    definition_id,
                };
                self.start_session(new, effort, choices, routing).await
            }
            Request::TrustFolder {
                folder,
                fingerprint,
            } => self
                .core
                .folder_trust()
                .trust(Path::new(&folder), &fingerprint)
                .map(|()| ResponseBody::Accepted)
                .map_err(|fault| core_error(fault.into())),
            Request::DistrustFolder { folder } => self
                .core
                .folder_trust()
                .distrust(&folder)
                .map(|()| ResponseBody::Accepted)
                .map_err(|failure| core_error(failure.into())),
            Request::ListTrustedFolders => Ok(ResponseBody::TrustedFolders {
                folders: self.core.folder_trust().folders(),
            }),
            Request::ListModels { agent } => {
                let models = self.core.models(agent).await.map_err(core_error)?;
                Ok(ResponseBody::Models { models })
            }
            Request::FindLocalModels => Ok(ResponseBody::LocalModels {
                local: self.core.local_models().await,
            }),
            Request::SetLocalModelFinding { find } => self
                .core
                .set_local_model_finding(find)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::SetLocalModelEnabled { id, enabled } => self
                .core
                .set_local_model_enabled(&id, enabled)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::SendMessage {
                session_id,
                text,
                delivery,
                routing,
                pictures,
                spoken,
            } => {
                if let Some(spoken) = &spoken {
                    let speaking = self.core.speak_to(&session_id, spoken.goes_ahead);
                    speaking.await.map_err(core_error)?;
                }
                let routing = routing.unwrap_or_default();
                let held = self
                    .core
                    .send_with_pictures(
                        &session_id,
                        text,
                        delivery,
                        routing,
                        &pictures,
                        spoken.as_ref(),
                    )
                    .await
                    .map_err(core_error)?;
                Ok(match held {
                    None => ResponseBody::Accepted,
                    Some(held) => ResponseBody::RoutingHeld { held },
                })
            }
            Request::HideSecrets { text } => {
                let (text, count) = hide_secrets(&text);
                Ok(ResponseBody::SecretsHidden { text, count })
            }
            Request::ListPictureWindows => {
                let core = Arc::clone(&self.core);
                let listed = tokio::task::spawn_blocking(move || core.picture_windows()).await;
                Ok(ResponseBody::PictureWindows {
                    windows: listed.unwrap_or_default(),
                })
            }
            Request::KeepPicture { name, png } => Ok(ResponseBody::PictureTaken {
                picture: self.core.keep_picture(&name, png),
            }),
            Request::TakePicture { window } => {
                let core = Arc::clone(&self.core);
                let taken = tokio::task::spawn_blocking(move || core.take_picture(&window)).await;
                Ok(ResponseBody::PictureTaken {
                    picture: taken.unwrap_or_default(),
                })
            }
            Request::ForgetPicture { id } => {
                self.core.forget_picture(&id);
                Ok(ResponseBody::Accepted)
            }
            Request::GetRouting => Ok(ResponseBody::Routing {
                settings: self.core.routing(),
            }),
            Request::SetRouting { settings } => self
                .core
                .save_routing(settings)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::TryRouting { text, plan_first } => Ok(ResponseBody::RoutingTrial {
                trial: self.core.try_routing(&text, plan_first),
            }),
            Request::HandOff {
                from_session_id,
                to_session_id,
                note,
            } => {
                let handoff_id = self
                    .core
                    .hand_off(&from_session_id, &to_session_id, note)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::HandedOff {
                    handoff_id,
                    to_session_id,
                })
            }
            Request::HandOffToNew {
                from_session_id,
                agent,
                note,
            } => {
                let (handoff_id, to_session_id) = self
                    .core
                    .hand_off_to_new(&from_session_id, agent, note)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::HandedOff {
                    handoff_id,
                    to_session_id,
                })
            }
            Request::PreviewMove { session_id, agent } => self
                .core
                .preview_move(&session_id, agent)
                .map(|preview| ResponseBody::MovePreview { preview })
                .map_err(core_error),
            Request::MoveSession {
                session_id,
                agent,
                fingerprint,
            } => self
                .core
                .move_session(&session_id, agent, &fingerprint)
                .await
                .map(|session_id| ResponseBody::SessionStarted { session_id })
                .map_err(core_error),
            Request::ForkSession { session_id, seq } => self
                .core
                .fork_session(&session_id, seq)
                .map(|session_id| ResponseBody::SessionStarted { session_id })
                .map_err(core_error),
            Request::GetSessionTree { session_id } => self
                .core
                .session_tree(&session_id)
                .map(|tree| ResponseBody::SessionTree { tree })
                .map_err(core_error),
            Request::SummariseBranch { session_id, model } => self
                .core
                .summarise_branch(&session_id, model)
                .await
                .map(|summary| ResponseBody::BranchSummary { summary })
                .map_err(core_error),
            Request::ScratchFolder => self
                .core
                .scratch_folder()
                .map(|folder| ResponseBody::ScratchFolder {
                    path: folder.display().to_string(),
                })
                .map_err(core_error),
            Request::StartScratchSession {
                prompt,
                agent,
                model,
                effort,
                definition_id,
                routing,
                choices,
            } => {
                let new = NewSession {
                    agent,
                    // The core gives it one of its own.
                    cwd: PathBuf::new(),
                    prompt,
                    model,
                    definition_id,
                };
                let start = match routing {
                    None => new.into(),
                    Some(input) => match self.core.pick_for_scratch(new, &input).await {
                        Ok(Picked::Go(start)) => *start,
                        Ok(Picked::Held(held)) => return Ok(ResponseBody::RoutingHeld { held }),
                        Err(failure) => return Err(core_error(failure)),
                    },
                };
                self.open_vault_for(&choices).await?;
                let start = start.with_effort(effort).with_choices(choices);
                let started = self.core.start_scratch_session(start.clone()).await;
                answer_to_start(&start, started)
            }
            Request::SuggestSessions => self
                .core
                .suggested_sessions()
                .map(|suggestions| ResponseBody::Suggestions { suggestions })
                .map_err(core_error),
            Request::EditDocument {
                session_id,
                document_id,
                version,
                text,
            } => {
                self.core
                    .edit_document(&session_id, &document_id, version, text)
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::RemoveSession { session_id } => {
                self.core
                    .remove_session(&session_id)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::DeleteSession { session_id } => {
                self.core
                    .delete_session(&session_id)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::MarkSession {
                session_id,
                title,
                pinned,
                unread,
                group,
                symbol,
            } => {
                let change = MarkChange {
                    title,
                    pinned,
                    unread,
                    group,
                    symbol,
                };
                self.core
                    .mark_session(&session_id, change)
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::SendQueuedNow {
                session_id,
                message_id,
            } => {
                self.core
                    .send_queued_now(&session_id, message_id)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::AskNothing { session_id, on } => {
                self.core.ask_nothing(&session_id, on).map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::StopSession { session_id } => {
                self.core
                    .stop_session(&session_id)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::AnswerPermission {
                request_id,
                fingerprint,
                decision,
            } => self
                .core
                .answer_permission(&request_id, &fingerprint, decision)
                .map(|()| ResponseBody::Accepted)
                .map_err(|refusal| {
                    error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
                }),
            Request::ListSessions => Ok(ResponseBody::Sessions {
                sessions: self.core.sessions().map_err(core_error)?,
            }),
            Request::SpendingSince { from_ms } => {
                let (turns, decisions) = self.core.spending_since(from_ms).map_err(core_error)?;
                Ok(ResponseBody::Spending { turns, decisions })
            }
            Request::ComputerUsage { folder } => self.computer_usage(folder).await,
            Request::SearchSessions { query } => self.search(&query).await,
            Request::ReplayEvents {
                session_id,
                after_seq,
            } => Ok(ResponseBody::Events {
                events: self
                    .core
                    .events_after(&session_id, after_seq)
                    .map_err(core_error)?,
            }),
            Request::AgentStatus => Ok(ResponseBody::AgentStatus {
                agents: self.core.agent_status().await,
            }),
            Request::AskAgentQuota { utc_offset_mins } => {
                let quotas = self.core.ask_quotas(utc_offset_mins).await;
                Ok(ResponseBody::AgentQuota {
                    quotas: quotas.map_err(core_error)?,
                })
            }
            Request::AgentQuota => Ok(ResponseBody::AgentQuota {
                quotas: self.core.agent_quotas().map_err(core_error)?,
            }),
            Request::GetAgentDefinitions => Ok(ResponseBody::AgentDefinitions {
                definitions: self.core.agent_definitions(),
                roles: self.core.agent_roles(),
                standings: self.core.agent_standings(),
            }),
            Request::SetAgentDefinitions { definitions } => self
                .core
                .save_agent_definitions(definitions)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::SetAgentRoles { roles } => self
                .core
                .save_agent_roles(roles)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::GetGuidelines => Ok(ResponseBody::Guidelines {
                guidelines: self.core.guidelines().map_err(core_error)?,
            }),
            Request::SetGuidelines { guidelines } => self
                .core
                .save_guidelines(&guidelines)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::ReadGuidelineFile { path } => Ok(ResponseBody::GuidelineFile {
                candidates: guideline_candidates(Path::new(&path)).map_err(core_error)?,
            }),
            Request::ImportGuidelines {
                path,
                project,
                texts,
            } => Ok(ResponseBody::Guidelines {
                guidelines: self
                    .core
                    .import_guidelines(Path::new(&path), &project, &texts)
                    .map_err(core_error)?,
            }),
            Request::PreviewInstructions { definition_id, cwd } => {
                let text = self
                    .core
                    .instructions(definition_id.as_deref(), Path::new(&cwd))
                    .map_err(core_error)?;
                Ok(ResponseBody::Instructions { text })
            }
            Request::GetPermissionSettings => Ok(ResponseBody::PermissionSettings {
                settings: self.core.permission_config(),
            }),
            Request::TryCommand { command } => Ok(ResponseBody::CommandTrial {
                trial: self.core.try_command(&command),
            }),
            Request::SetPermissionSettings { settings } => self
                .core
                .save_permission_config(settings)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::GetPolicy => Ok(ResponseBody::Policy {
                policy: self.core.limits().report(),
            }),
            Request::ReadPolicyAgain => {
                let policy = self.core.read_policy_again().await;
                if let Some(api) = &self.api {
                    api.settle().await;
                }
                if let Some(webhook) = &self.webhook {
                    webhook.settle().await;
                }
                if let (Some(door), Some(itself)) = (&self.web_page, self.itself.get()) {
                    door.settle(itself).await;
                }
                self.core.bridge().look_again();
                self.core.phones().look_again();
                if let Some(door) = &self.phones {
                    door.settle().await;
                }
                Ok(ResponseBody::Policy { policy })
            }
            Request::GetAgentLimits => Ok(ResponseBody::AgentLimits {
                limits: self.core.agent_limits(),
                paused: self.core.paused(),
            }),
            Request::SetAgentLimits { limits } => self
                .core
                .save_agent_limits(limits)
                .map(|warn_about_usage| ResponseBody::AgentLimitsSaved { warn_about_usage })
                .map_err(core_error),
            Request::PauseAll => {
                self.core.pause_all().await;
                Ok(ResponseBody::Accepted)
            }
            Request::ResumeAll => {
                self.core.resume_all().await;
                Ok(ResponseBody::Accepted)
            }
            Request::ListAgentHistory => self.list_agent_history().await,
            Request::AddAgentSessions {
                agent: AgentKind::Claude,
                agent_session_ids,
            } => self
                .core
                .add_listed_agent_sessions(&agent_session_ids)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::RemoveAgentSession {
                agent: AgentKind::Claude,
                agent_session_id,
            } => self
                .core
                .remove_listed_agent_session(&agent_session_id)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::ReadAgentHistory {
                agent: AgentKind::Claude,
                agent_session_id,
            } => self.read_agent_history(agent_session_id).await,
            Request::AddAgentSessions {
                agent: AgentKind::Codex | AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin,
                ..
            }
            | Request::RemoveAgentSession {
                agent: AgentKind::Codex | AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin,
                ..
            }
            | Request::ReadAgentHistory {
                agent: AgentKind::Codex | AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin,
                ..
            } => Err(error(
                ErrorCode::InvalidRequest,
                "Phoenix does not read this agent's history",
            )),
            Request::AnswerSecret {
                request_id,
                fingerprint,
                values,
            } => self
                .core
                .answer_secret(&request_id, &fingerprint, values)
                .map(|()| ResponseBody::Accepted)
                .map_err(|refusal| {
                    error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
                }),
            Request::AnswerQuestion {
                request_id,
                fingerprint,
                answers,
            } => self
                .core
                .answer_question(&request_id, &fingerprint, answers)
                .map(|()| ResponseBody::Accepted)
                .map_err(|refusal| {
                    error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
                }),
            Request::RepeatInterrupted { session_id, seq } => self
                .core
                .repeat_interrupted(&session_id, seq)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::SetPlanGate { session_id, on } => self
                .core
                .set_plan_gate(&session_id, on)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::ChangeModel {
                session_id,
                model,
                effort,
            } => self
                .core
                .change_model(&session_id, model, effort)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::MeasureContext { session_id } => {
                self.core.measure_context(&session_id).await;
                Ok(ResponseBody::Accepted)
            }
            Request::CompactSession { session_id } => self
                .core
                .compact_session(&session_id)
                .await
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::AnswerPlan {
                request_id,
                fingerprint,
                approve,
            } => self
                .core
                .answer_plan(&request_id, &fingerprint, approve)
                .map(|()| ResponseBody::Accepted)
                .map_err(|refusal| {
                    error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
                }),
            Request::AnswerSettingsDraft {
                session_id,
                draft_id,
                fingerprint,
                answer,
            } => self
                .core
                .answer_settings_draft(&session_id, &draft_id, &fingerprint, answer)
                .map(|choices| ResponseBody::LookToApply { choices })
                .map_err(|refusal| match refusal {
                    DraftError::Store(failure) => core_error(failure.into()),
                    refusal => error(ErrorCode::UnknownPermissionRequest, &refusal.to_string()),
                }),
            Request::AnswerSkillSuggestion {
                session_id,
                suggestion_id,
                fingerprint,
                add,
            } => self
                .core
                .answer_skill_suggestion(&session_id, &suggestion_id, &fingerprint, add)
                .map(|changed| match changed {
                    Some(changed) => ResponseBody::SkillsChanged { changed },
                    None => ResponseBody::Accepted,
                })
                .map_err(suggestion_error),
            Request::AnswerAgentSuggestion {
                session_id,
                suggestion_id,
                fingerprint,
                add,
                choice,
            } => self
                .core
                .answer_agent_suggestion(&session_id, &suggestion_id, &fingerprint, add, choice)
                .map(|adding| match adding {
                    Some(adding) => ResponseBody::AgentSuggestionAnswered { adding },
                    None => ResponseBody::Accepted,
                })
                .map_err(suggestion_error),
            Request::LookAtSkillSource {
                session_id,
                suggestion_id,
                fingerprint,
            } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || {
                    core.look_at_skill_source(&session_id, suggestion_id, fingerprint)
                })
                .await
                .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                .map(|()| ResponseBody::Accepted)
                .map_err(suggestion_error)
            }
            Request::AnswerSkillSource {
                session_id,
                suggestion_id,
                fingerprint,
                ids,
            } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || {
                    core.answer_skill_source(&session_id, &suggestion_id, &fingerprint, &ids)
                })
                .await
                .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                .map(|refused| ResponseBody::SkillSourceAnswered { refused })
                .map_err(suggestion_error)
            }
            Request::GetWorkspaceSettings => Ok(ResponseBody::WorkspaceSettings {
                settings: self.core.workspace_settings(),
            }),
            Request::SetWorkspaceSettings { settings } => self
                .core
                .save_workspace_settings(settings)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::ProjectChanges { folder } => self
                .in_workspace(move |work| work.changes(Path::new(&folder)))
                .await
                .map(|changes| ResponseBody::ProjectChanges { changes }),
            Request::FileDifference { folder, path } => self
                .in_workspace(move |work| work.difference(Path::new(&folder), &path))
                .await
                .map(|difference| ResponseBody::FileDifference { difference }),
            Request::ListWorktrees { folder } => self.list_worktrees(folder).await,
            Request::RemoveWorktree { path } => self.remove_worktree(PathBuf::from(path)).await,
            Request::ListCheckpoints { folder } => self
                .in_workspace(move |work| work.list_checkpoints(Path::new(&folder)))
                .await
                .map(|checkpoints| ResponseBody::Checkpoints { checkpoints }),
            Request::PreviewCheckpoint { folder, id } => self
                .in_workspace(move |work| work.preview(Path::new(&folder), &id))
                .await
                .map(|changes| ResponseBody::CheckpointPreview { changes }),
            Request::RestoreCheckpoint { folder, id } => {
                self.restore_checkpoint(PathBuf::from(folder), id).await
            }
            Request::ListSavedRules => Ok(ResponseBody::SavedRules {
                rules: self.core.saved_rules().map_err(core_error)?,
            }),
            Request::RemoveSavedRule { id } => self
                .core
                .remove_saved_rule(&id)
                .map(|()| ResponseBody::Accepted)
                .map_err(core_error),
            Request::AuditSecurity => Ok(ResponseBody::SecurityAudit {
                audit: audit(
                    &self.core,
                    self.audit_sources.as_ref(),
                    self.backups.as_deref(),
                )
                .map_err(core_error)?,
            }),
            Request::DiagnosticPackage => self.diagnostic_package().await,
            Request::GetVaultSettings => {
                let vault = self.core.vault();
                Ok(ResponseBody::VaultSettings {
                    settings: vault.settings(),
                    folder: vault.folder().display().to_string(),
                })
            }
            Request::SetVaultSettings { settings } => {
                self.save_vault(settings).await?;
                Ok(ResponseBody::Accepted)
            }
            Request::ListVaultNotes => self
                .at_vault(|door| Ok(door.open()?.list()?))
                .await
                .map(|listing| ResponseBody::VaultNotes { listing }),
            Request::ReadVaultNote { path } => self
                .at_vault(move |door| Ok(door.open()?.read(&path)?))
                .await
                .map(|note| ResponseBody::VaultNote { note }),
            Request::SearchVaultNotes { query } => self
                .at_vault(move |door| Ok(door.open()?.search(&query, VAULT_HITS)?))
                .await
                .map(|hits| ResponseBody::VaultHits { hits }),
            Request::WriteVaultNote {
                path,
                text,
                based_on,
            } => self
                .at_vault(move |door| Ok(door.open()?.write(&path, &text, based_on.as_deref())?))
                .await
                .map(|write| ResponseBody::VaultWrite { write }),
            Request::RemoveVaultNote { path, version } => self
                .at_vault(move |door| Ok(door.open()?.remove(&path, &version)?))
                .await
                .map(|removal| ResponseBody::VaultRemoval { removal }),
            Request::RemoveVaultFolder { path } => self
                .at_vault(move |door| Ok(door.open()?.remove_folder(&path)?))
                .await
                .map(|removal| ResponseBody::VaultFolderRemoval { removal }),
            Request::ListVaultVersions => self
                .at_vault(|door| Ok(door.open()?.versions()?))
                .await
                .map(|versions| ResponseBody::VaultVersions { versions }),
            Request::RestoreVaultVersion { id } => self
                .at_vault(move |door| Ok(door.open()?.restore(&id)?))
                .await
                .map(|path| ResponseBody::VaultRestore { path }),
            Request::DeleteVaultVersions { ids } => self
                .at_vault(move |door| Ok(door.open()?.delete_versions(&ids)?))
                .await
                .map(|()| ResponseBody::Accepted),
            Request::LookOverVaultCarry { way, folder } => {
                let kept = self.not_for_notes();
                self.at_vault(move |door| door.look_over_carry(way, Path::new(&folder), &kept))
                    .await
                    .map(|carry| ResponseBody::VaultCarry { carry })
            }
            Request::CarryVault { way, folder } => {
                let kept = self.not_for_notes();
                self.at_vault(move |door| door.carry(way, Path::new(&folder), &kept))
                    .await
                    .map(|carry| ResponseBody::VaultCarry { carry })
            }
            Request::ListObsidianVaults => Ok(ResponseBody::ObsidianVaults {
                folders: self
                    .obsidian_list
                    .as_deref()
                    .map(obsidian_vaults)
                    .unwrap_or_default()
                    .iter()
                    .map(|folder| folder.display().to_string())
                    .collect(),
            }),
            Request::ListLibrary => {
                let projects = self.projects()?;
                self.in_library(move |library| library.look(&projects))
                    .await
                    .map(|listing| ResponseBody::Library { listing })
            }
            Request::OpenLibraryFile { id } => self
                .in_library(move |library| library.open(&id))
                .await
                .map(|opening| ResponseBody::LibraryFile { opening }),
            Request::PreviewLibraryFile { id, text, version } => self
                .in_library(move |library| library.preview(&id, &text, &version))
                .await
                .map(|preview| ResponseBody::LibraryPreview { preview }),
            Request::FindSkills { query } => self
                .in_library(move |library| library.find(&query))
                .await
                .map(|finds| ResponseBody::SkillsFound { finds }),
            Request::ChangeSkills { change } => self
                .in_library(move |library| library.change(&change))
                .await
                .map(|changed| ResponseBody::SkillsChanged { changed }),
            Request::SaveLibraryFile {
                id,
                text,
                version,
                fingerprint,
            } => self
                .in_library(move |library| library.save(&id, &text, &version, &fingerprint))
                .await
                .map(|save| ResponseBody::LibrarySave { save }),
            Request::Memory { request } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || core.memory(request))
                    .await
                    .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                    .map(|reply| ResponseBody::Memory { reply })
                    .map_err(core_error)
            }
            Request::Mcp { request } => self
                .core
                .mcp()
                .answer(request)
                .await
                .map(|reply| ResponseBody::Mcp { reply })
                .map_err(|failure| core_error(failure.into())),
            Request::Container { request } => self
                .core
                .containers()
                .answer(request)
                .await
                .map(|reply| ResponseBody::Container { reply })
                .map_err(|failure| core_error(failure.into())),
            Request::LocalApi { request } => match &self.api {
                Some(api) => api
                    .on_request(request)
                    .await
                    .map(|reply| ResponseBody::LocalApi { reply })
                    .map_err(|failure| core_error(failure.into())),
                None => Err(forbidden()),
            },
            Request::Watcher { request } => self
                .core
                .set_watcher(request)
                .map(|reply| ResponseBody::Watcher { reply })
                .map_err(|failure| core_error(failure.into())),
            Request::FinishNotice { request } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || core.finish_notices().answer(request))
                    .await
                    .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                    .map(|reply| ResponseBody::FinishNotice { reply })
                    .map_err(|failure| core_error(failure.into()))
            }
            Request::Board { request } => self.on_board(request).await,
            Request::Routines { request } => self.on_routines(request).await,
            Request::Triggers { request } => self.on_triggers(request).await,
            Request::Phones { request } => {
                let door = self.phones.as_ref().ok_or_else(forbidden)?;
                door.on_request(request)
                    .await
                    .map(|reply| ResponseBody::Phones { reply })
                    .map_err(|failure| core_error(failure.into()))
            }
            Request::WebPage { request } => self.on_web_page(request).await,
            Request::Bridge { request } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || core.bridge().answer(request))
                    .await
                    .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                    .map(|reply| ResponseBody::Bridge { reply })
                    .map_err(|failure| core_error(failure.into()))
            }
            Request::Plugins { request } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || core.answer_about_plugins(request))
                    .await
                    .map_err(|_| error(ErrorCode::Internal, "the work was interrupted"))?
                    .map(|reply| ResponseBody::Plugins { reply })
                    .map_err(|failure| core_error(failure.into()))
            }
            Request::Browser { request } => self.on_browser(request).await,
            Request::Logins { request } => self.on_logins(request),
            Request::Recipes { request } => self.on_recipes(request).await,
            Request::LaterMessages { request } => {
                let reply = self.core.later_messages(request).map_err(core_error)?;
                Ok(ResponseBody::LaterMessages { reply })
            }
            Request::Room { request } => self
                .core
                .room(request)
                .await
                .map(|reply| ResponseBody::Room { reply })
                .map_err(core_error),
            Request::Merge { request } => {
                let reply = self.core.merges().answer(request).await;
                reply
                    .map(|reply| ResponseBody::Merge { reply })
                    .map_err(|failure| {
                        eprintln!("phoenixd: {failure}");
                        error(ErrorCode::Internal, "the merge queue could not do this")
                    })
            }
            Request::ListBackups => self
                .in_backups(|backups| Ok(backups.list()))
                .await
                .map(|listing| ResponseBody::Backups { listing }),
            Request::SetBackupFolder { folder } => self
                .in_backups(move |backups| backups.set_folder(&folder))
                .await
                .map(|problem| ResponseBody::BackupFolder { problem }),
            Request::SetBackupCare { care } => self
                .in_backups(move |backups| backups.set_care(care))
                .await
                .map(|()| ResponseBody::Accepted),
            Request::MakeBackup { hide_secrets } => self
                .in_backups(move |backups| backups.make(hide_secrets))
                .await
                .map(|write| ResponseBody::BackupWrite { write }),
            Request::PreviewBackup { file, key_file } => self
                .in_backups(move |backups| {
                    backups.preview(&file, key_file.as_deref().map(Path::new))
                })
                .await
                .map(|opening| ResponseBody::BackupPreview { opening }),
            Request::RestoreBackup {
                file,
                key_file,
                fingerprint,
                hide_secrets,
            } => {
                let Some(held) = self.core.hold_every_turn() else {
                    return Ok(ResponseBody::BackupRestore {
                        restore: BackupRestore::Busy,
                    });
                };
                let restore = self
                    .in_backups(move |backups| {
                        let key_file = key_file.as_deref().map(Path::new);
                        backups.restore(&file, key_file, &fingerprint, hide_secrets)
                    })
                    .await?;
                drop(held);
                Ok(ResponseBody::BackupRestore { restore })
            }
            Request::SetBackupRemote { address, on } => self
                .in_backups(move |backups| backups.set_remote(address.as_deref(), on))
                .await
                .map(|problem| ResponseBody::BackupRemote { problem }),
            Request::SendBackup { file } => self
                .in_backups(move |backups| backups.send(&file))
                .await
                .map(|sending| ResponseBody::BackupSent { sending }),
            Request::ExportChats { folder, style } => {
                let core = Arc::clone(&self.core);
                tokio::task::spawn_blocking(move || core.export_chats(Path::new(&folder), &style))
                    .await
                    .map_err(|_| error(ErrorCode::Internal, "the writing was interrupted"))?
                    .map(|export| ResponseBody::ChatsExported { export })
                    .map_err(core_error)
            }
            Request::ExportBackupKey { folder } => {
                let projects = self.projects()?;
                self.in_backups(move |backups| backups.export_key(Path::new(&folder), &projects))
                    .await
                    .map(|export| ResponseBody::BackupKeyExport { export })
            }
            Request::CloseComputer { session_id } => {
                self.core.close_computer(&session_id);
                Ok(ResponseBody::Accepted)
            }
            Request::AskPermission { .. }
            | Request::RunWithSecret { .. }
            | Request::UseVault { .. }
            | Request::ShowApp { .. }
            | Request::UseMemory { .. }
            | Request::UseRoom { .. }
            | Request::UseComputer { .. }
            | Request::UseBrowser { .. }
            | Request::UsePlan { .. }
            | Request::ProposeSettings { .. }
            | Request::UseSkill { .. }
            | Request::Weather { .. }
            | Request::UsePhone { .. }
            | Request::UseThread { .. }
            | Request::UseDocument { .. }
            | Request::SuggestSkill { .. }
            | Request::SuggestAgent { .. }
            | Request::SuggestSkillsFrom { .. }
            | Request::StartMcpServer { .. }
            | Request::RelayToMcpServer { .. }
            | Request::McpHeaders { .. } => Err(forbidden()),
        }
    }
}

impl<L: AgentLauncher> CoreService<L> {
    /// The notes are files, so work on them runs beside the server too.
    async fn at_vault<T: Send + 'static>(
        &self,
        work: impl FnOnce(&VaultDoor) -> Result<T, DoorError> + Send + 'static,
    ) -> Result<T, RpcError> {
        let vault = Arc::clone(self.core.vault());
        tokio::task::spawn_blocking(move || work(&vault))
            .await
            .map_err(|_| error(ErrorCode::Internal, "the work on the notes was interrupted"))?
            .map_err(vault_error)
    }

    async fn save_vault(&self, settings: VaultSettings) -> Result<(), RpcError> {
        let mut kept = self.core.folders_in_use();
        kept.extend(self.program_folder.clone());
        self.at_vault(move |door| door.save(settings, &kept)).await
    }

    /// Turns the vault on for a chat the user wants a note of. Nothing else
    /// about it changes: no agent may read or write more than before.
    async fn open_vault_for(&self, choices: &SessionChoices) -> Result<(), RpcError> {
        let settings = self.core.vault().settings();
        if settings.on || !matches!(choices.note, Some(NoteAnswer::Yes { .. })) {
            return Ok(());
        }
        self.save_vault(VaultSettings {
            on: true,
            ..settings
        })
        .await
    }

    /// Where the user's notes are not copied to or from.
    fn not_for_notes(&self) -> Vec<PathBuf> {
        let own = self.core.own_folders().into_iter();
        own.chain(self.program_folder.clone()).collect()
    }

    /// Commands and skills are files too.
    async fn in_library<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Library) -> T + Send + 'static,
    ) -> Result<T, RpcError> {
        let unavailable = |what| error(ErrorCode::Internal, what);
        let library = self.library.clone();
        let library = library.ok_or_else(|| unavailable("this core has no library"))?;
        tokio::task::spawn_blocking(move || work(&library))
            .await
            .map_err(|_| unavailable("the work on the files was interrupted"))
    }

    /// A backup reads and writes the whole record.
    async fn in_backups<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Backups) -> Result<T, StoreError> + Send + 'static,
    ) -> Result<T, RpcError> {
        let failed = |what| error(ErrorCode::Internal, what);
        let backups = self.backups.clone();
        let backups = backups.ok_or_else(|| failed("this core makes no backups"))?;
        tokio::task::spawn_blocking(move || work(&backups))
            .await
            .map_err(|_| failed("the work on the backup was interrupted"))?
            .map_err(|failure| {
                eprintln!("phoenixd: {failure}");
                failed("the event store failed")
            })
    }

    /// The folders of the listed sessions, the last used first. A worktree
    /// of Phoenix's stands for its repository.
    fn projects(&self) -> Result<Vec<PathBuf>, RpcError> {
        let mut projects = Vec::new();
        for session in self.core.sessions().map_err(core_error)? {
            let project = repository_of(Path::new(&session.cwd)).to_path_buf();
            if !session.removed && project.is_absolute() && !projects.contains(&project) {
                projects.push(project);
            }
        }
        Ok(projects)
    }

    /// Git work waits on other programs, so it runs beside the server.
    pub(crate) async fn in_workspace<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Workspace) -> Result<T, WorkspaceError> + Send + 'static,
    ) -> Result<T, RpcError> {
        let workspace = Arc::clone(&self.workspace);
        tokio::task::spawn_blocking(move || work(&workspace))
            .await
            .map_err(|_| error(ErrorCode::Internal, "the git work was interrupted"))?
            .map_err(|failure| {
                eprintln!("phoenixd: {failure}");
                error(ErrorCode::Internal, "git could not do this")
            })
    }

    async fn start_session(
        &self,
        new: NewSession,
        effort: Option<String>,
        choices: SessionChoices,
        routing: Option<RoutingInput>,
    ) -> Result<ResponseBody, RpcError> {
        if !new.cwd.is_dir() {
            return Err(error(
                ErrorCode::InvalidRequest,
                "the project folder does not exist",
            ));
        }
        // Before a worktree is made: a message that is held starts nothing.
        let start = match routing {
            None => new.into(),
            Some(input) => match self.core.pick_for(new, &input).await.map_err(core_error)? {
                Picked::Go(start) => *start,
                Picked::Held(held) => return Ok(ResponseBody::RoutingHeld { held }),
            },
        };
        self.open_vault_for(&choices).await?;
        let mut start = start.with_effort(effort).with_choices(choices);
        let worktree = self.worktree_for(&start.new).await?;
        if let Some(worktree) = &worktree {
            start.new.cwd.clone_from(&worktree.path);
        }
        let started = self.core.start_session(start.clone()).await;
        if started.is_err()
            && let Some(worktree) = worktree
        {
            self.take_back(worktree).await;
        }
        answer_to_start(&start, started)
    }

    /// Closes the worktree of a session that did not start. The user hears
    /// why the agent did not start, not of this.
    pub(crate) async fn take_back(&self, worktree: Worktree) {
        let _ = self
            .in_workspace(move |work| work.close_unused(&worktree))
            .await;
    }

    /// A worktree of its own for a new session, when the user wants one and
    /// its folder can have one. A local model changes no file.
    async fn worktree_for(&self, new: &NewSession) -> Result<Option<Worktree>, RpcError> {
        let wanted = self.core.workspace_settings().worktree_per_session;
        if !wanted || new.agent == AgentKind::Local {
            return Ok(None);
        }
        let (folder, prompt, unique) = (new.cwd.clone(), new.prompt.clone(), short_id()?);
        self.in_workspace(move |work| work.open_for_session(&folder, &prompt, &unique))
            .await
    }

    async fn list_worktrees(&self, folder: String) -> Result<ResponseBody, RpcError> {
        let states = self
            .in_workspace(move |work| work.worktrees(Path::new(&folder)))
            .await?;
        let worktrees = states
            .into_iter()
            .map(|state| {
                let open = self.core.open_sessions_in(&state.path);
                worktree_info(state, open)
            })
            .collect();
        Ok(ResponseBody::Worktrees { worktrees })
    }

    async fn remove_worktree(&self, path: PathBuf) -> Result<ResponseBody, RpcError> {
        let held = self.core.hold_turns_in(&path);
        if held.is_none() || !self.core.open_sessions_in(&path).is_empty() {
            return Ok(ResponseBody::WorktreeRemoval {
                removal: WorktreeRemoval::InUse,
            });
        }
        let removal = self
            .in_workspace(move |work| work.remove_worktree(&path))
            .await?;
        drop(held);
        Ok(ResponseBody::WorktreeRemoval { removal })
    }

    async fn restore_checkpoint(
        &self,
        folder: PathBuf,
        id: String,
    ) -> Result<ResponseBody, RpcError> {
        let Some(held) = self.core.hold_turns_in(&folder) else {
            return Ok(ResponseBody::CheckpointRestore {
                restore: CheckpointRestore::Busy,
            });
        };
        let restore = self
            .in_workspace(move |work| work.restore(&folder, &id))
            .await?;
        drop(held);
        Ok(ResponseBody::CheckpointRestore { restore })
    }

    /// The CLI's sessions, with anything secret-shaped in their titles
    /// hidden: the window shows what the store would have masked.
    async fn list_agent_history(&self) -> Result<ResponseBody, RpcError> {
        let history = Arc::clone(&self.claude_history);
        let mut entries = tokio::task::spawn_blocking(move || history.list())
            .await
            .map_err(|_| history_unreadable())?
            .map_err(|_| history_unreadable())?;
        let listed = self.core.listed_agent_sessions().map_err(core_error)?;
        for entry in &mut entries {
            entry.title = mask_secrets(&entry.title).into_owned();
            entry.in_list = listed.contains(&entry.agent_session_id);
        }
        Ok(ResponseBody::AgentHistory { entries })
    }

    async fn computer_usage(&self, folder: Option<String>) -> Result<ResponseBody, RpcError> {
        let computer = Arc::clone(&self.computer);
        let agents = self.core.agent_processes();
        // Without a project, the disk the user's own files are on.
        let disk_of = folder
            .map(PathBuf::from)
            .filter(|folder| folder.is_absolute())
            .or_else(std::env::home_dir)
            .unwrap_or_default();
        tokio::task::spawn_blocking(move || computer.usage(&agents, &disk_of))
            .await
            .map(|usage| ResponseBody::ComputerUsage { usage })
            .map_err(|_| error(ErrorCode::Internal, "the computer could not be measured"))
    }

    async fn diagnostic_package(&self) -> Result<ResponseBody, RpcError> {
        let agents = self.core.agent_status().await;
        let core = Arc::clone(&self.core);
        tokio::task::spawn_blocking(move || core.diagnostic_package(&agents))
            .await
            .map_err(|_| error(ErrorCode::Internal, "the package could not be made"))?
            .map(|text| ResponseBody::DiagnosticPackage { text })
            .map_err(core_error)
    }

    async fn search(&self, query: &str) -> Result<ResponseBody, RpcError> {
        let Some(words) = SearchWords::new(query) else {
            return Ok(ResponseBody::SearchResults {
                results: Vec::new(),
                in_agent_history: Vec::new(),
            });
        };
        let core = Arc::clone(&self.core);
        let history = Arc::clone(&self.claude_history);
        tokio::task::spawn_blocking(move || {
            let results = core.search(&words).map_err(core_error)?;
            let in_agent_history = core
                .listed_agent_sessions()
                .map_err(core_error)?
                .iter()
                // One the CLI has deleted since has nothing to find.
                .filter_map(|id| found_in_transcript(&words, id, &history.read(id).ok()?))
                .collect();
            Ok(ResponseBody::SearchResults {
                results,
                in_agent_history,
            })
        })
        .await
        .map_err(|_| error(ErrorCode::Internal, "the search was interrupted"))?
    }

    async fn read_agent_history(&self, agent_session_id: String) -> Result<ResponseBody, RpcError> {
        let history = Arc::clone(&self.claude_history);
        let events = tokio::task::spawn_blocking(move || history.read(&agent_session_id))
            .await
            .map_err(|_| history_unreadable())?
            .map_err(|failure| match failure {
                HistoryError::InvalidId => error(ErrorCode::InvalidRequest, "not a session id"),
                HistoryError::NotFound => {
                    error(ErrorCode::UnknownSession, "no such session of the agent")
                }
                HistoryError::Io(_) => history_unreadable(),
            })?;
        Ok(ResponseBody::AgentTranscript {
            events: events.into_iter().map(masked).collect(),
        })
    }
}

/// An agent that is not ready is told of with the rule that picked it, if one
/// did.
fn answer_to_start(
    start: &Start,
    started: Result<String, CoreError>,
) -> Result<ResponseBody, RpcError> {
    match started {
        Ok(session_id) => Ok(ResponseBody::SessionStarted { session_id }),
        Err(CoreError::AgentNotReady(state)) => match start.stopped_by(state.clone()) {
            Some(held) => Ok(ResponseBody::RoutingHeld { held }),
            None => Err(core_error(CoreError::AgentNotReady(state))),
        },
        Err(failure) => Err(core_error(failure)),
    }
}

/// The newest message of a transcript that holds every word. The CLI keeps
/// no time with it that Phoenix could trust, so the window dates it by the
/// session.
fn found_in_transcript(
    words: &SearchWords,
    agent_session_id: &str,
    transcript: &[EventKind],
) -> Option<SearchResult> {
    transcript.iter().enumerate().rev().find_map(|(at, kind)| {
        let (EventKind::UserMessage { text } | EventKind::AssistantText { text }) = kind else {
            return None;
        };
        Some(SearchResult {
            session_id: agent_session_id.to_owned(),
            seq: u64::try_from(at).ok()? + 1,
            at_ms: 0,
            snippet: words.snippet(&mask_secrets(text))?,
        })
    })
}

fn masked(kind: EventKind) -> EventKind {
    let Ok(mut value) = serde_json::to_value(&kind) else {
        return kind;
    };
    mask_json(&mut value);
    serde_json::from_value(value).unwrap_or(EventKind::Unknown)
}

fn history_unreadable() -> RpcError {
    error(
        ErrorCode::Internal,
        "the agent's session folder could not be read",
    )
}

pub(crate) fn forbidden() -> RpcError {
    error(
        ErrorCode::Forbidden,
        "this connection may not send this request",
    )
}

fn server_not_given() -> RpcError {
    error(
        ErrorCode::Forbidden,
        "this session was not given the server, or it was started already",
    )
}

pub(crate) fn error(code: ErrorCode, message: &str) -> RpcError {
    RpcError {
        code,
        message: message.to_owned(),
        agent_state: None,
        untrusted_folder: None,
    }
}

/// Tells the branches of two sessions with the same first words apart.
fn short_id() -> Result<String, RpcError> {
    let mut bytes = [0; SHORT_ID_BYTES];
    getrandom::fill(&mut bytes)
        .map_err(|_| error(ErrorCode::Internal, "no random number was available"))?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

fn suggestion_error(refusal: SuggestionError) -> RpcError {
    match refusal {
        SuggestionError::Store(failure) => core_error(failure.into()),
        SuggestionError::Closed => error(ErrorCode::LockedByPolicy, &refusal.to_string()),
        SuggestionError::NotOpen | SuggestionError::NotWhatWasShown => {
            error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
        }
    }
}

fn vault_error(failure: DoorError) -> RpcError {
    let code = match &failure {
        DoorError::Off => ErrorCode::VaultOff,
        DoorError::LockedByPolicy => ErrorCode::LockedByPolicy,
        DoorError::UnusableFolder
        | DoorError::Vault(VaultError::LeadsOut)
        | DoorError::Carry(CarryError::SameFolder) => ErrorCode::InvalidRequest,
        DoorError::Vault(VaultError::Io(_)) | DoorError::Carry(CarryError::Io(_)) => {
            ErrorCode::VaultUnavailable
        }
        DoorError::Store(_) => ErrorCode::Internal,
    };
    error(code, &failure.to_string())
}

pub(crate) fn core_error(failure: CoreError) -> RpcError {
    match failure {
        CoreError::UnknownSession => error(ErrorCode::UnknownSession, "no such running session"),
        CoreError::AgentNotReady(state) => RpcError {
            code: ErrorCode::AgentNotReady,
            message: "the agent cannot be started".to_owned(),
            agent_state: Some(state),
            untrusted_folder: None,
        },
        CoreError::FolderNotTrusted(folder) => RpcError {
            untrusted_folder: Some(folder),
            ..error(
                ErrorCode::FolderNotTrusted,
                "the user does not trust the folder yet",
            )
        },
        CoreError::InvalidRule(reason) => error(ErrorCode::InvalidRequest, &reason.to_string()),
        CoreError::InvalidAgentSessionId => error(ErrorCode::InvalidRequest, "not a session id"),
        CoreError::InvalidLimit => error(
            ErrorCode::InvalidRequest,
            "at least one agent must be allowed to work",
        ),
        CoreError::InvalidHandoff => error(
            ErrorCode::InvalidRequest,
            "work can be handed only to another session, with a note or a reply to carry",
        ),
        CoreError::RecipeNotReady => error(ErrorCode::InvalidRequest, "the recipe cannot run"),
        CoreError::InvalidDefinition => error(
            ErrorCode::InvalidRequest,
            "every agent needs an id of its own and a name",
        ),
        CoreError::InvalidRole
        | CoreError::InvalidDocument
        | CoreError::InvalidGuideline
        | CoreError::UnreadableFile
        | CoreError::FileChanged
        | CoreError::MovingIsOff
        | CoreError::InvalidMove
        | CoreError::InvalidFork
        | CoreError::NothingToSummarise
        | CoreError::InvalidRouting
        | CoreError::HeldByRouting(_)
        | CoreError::NothingInterrupted
        | CoreError::NotCompactable
        | CoreError::UnknownPicture
        | CoreError::NothingToTrust
        | CoreError::MissingFolder => error(ErrorCode::InvalidRequest, &failure.to_string()),
        CoreError::NoSummary | CoreError::NoScratchFolder(_) => {
            error(ErrorCode::Internal, &failure.to_string())
        }
        CoreError::ConversationChanged => {
            error(ErrorCode::ConversationChanged, &failure.to_string())
        }
        CoreError::PermissionNotEnforceable => error(
            ErrorCode::PermissionNotEnforceable,
            "this agent CLI cannot be held to the definition's permissions",
        ),
        CoreError::InvalidModel => error(ErrorCode::InvalidRequest, "not a model id"),
        CoreError::InvalidEffort => error(ErrorCode::InvalidRequest, "not an effort"),
        CoreError::InVault => error(ErrorCode::InvalidRequest, &failure.to_string()),
        CoreError::ModelsUnavailable => error(
            ErrorCode::Internal,
            "the agent did not say which models it offers",
        ),
        CoreError::PluginAgentUnavailable => {
            error(ErrorCode::PluginAgentUnavailable, &failure.to_string())
        }
        CoreError::LocalModelUnavailable => error(
            ErrorCode::LocalModelUnavailable,
            "this local model is not switched on",
        ),
        CoreError::LockedByPolicy => error(ErrorCode::LockedByPolicy, &failure.to_string()),
        CoreError::Store(_) => error(ErrorCode::Internal, "the event store failed"),
    }
}

/// The text without what looks like a secret in it, and how many were hidden.
fn hide_secrets(text: &str) -> (String, u32) {
    let marks = |text: &str| text.matches(MASK).count();
    let hidden = mask_secrets(text).into_owned();
    let count = marks(&hidden).saturating_sub(marks(text));
    (hidden, u32::try_from(count).unwrap_or(u32::MAX))
}
