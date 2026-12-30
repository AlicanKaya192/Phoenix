//! What a tab of the user's browser may ask for.
//!
//! Each request is named here, so that a new one is closed to a tab until
//! somebody has decided about it.

use phoenix_protocol::{MemoryRequest, Request, RoutineRequest, WebPageRequest};

/// What a tab does with the user's chats: it reads them and writes in them.
/// It answers no card, gives no permission and changes no setting.
pub(crate) fn reads_or_writes(request: &Request) -> bool {
    match request {
        // Words that were spoken may go ahead without a card; nobody speaks
        // to a tab.
        Request::StartSession { choices, .. } | Request::StartScratchSession { choices, .. } => {
            choices.spoken.is_none()
        }
        Request::SendMessage { spoken, .. } => spoken.is_none(),
        _ => matches!(
            request,
            Request::Hello { .. }
                // The chats.
                | Request::ListSessions
                | Request::SearchSessions { .. }
                | Request::ReplayEvents { .. }
                | Request::GetSessionTree { .. }
                | Request::SuggestSessions
                | Request::ScratchFolder
                | Request::StopSession { .. }
                | Request::PauseAll
                | Request::MarkSession { .. }
                | Request::LaterMessages { .. }
                | Request::AnswerQuestion { .. }
                | Request::ListAgentHistory
                | Request::ReadAgentHistory { .. }
                | Request::MeasureContext { .. }
                | Request::Memory {
                    request: MemoryRequest::OfSession { .. }
                }
                // What the page shows around them.
                | Request::AgentStatus
                | Request::WebPage {
                    request: WebPageRequest::Look
                }
                | Request::Routines {
                    request: RoutineRequest::Look
                }
                | Request::AgentQuota
                | Request::AskAgentQuota { .. }
                | Request::FindLocalModels
                | Request::GetVaultSettings
                | Request::SpendingSince { .. }
                | Request::ListModels { .. }
                | Request::GetAgentDefinitions
                | Request::GetPermissionSettings
                | Request::GetPolicy
                | Request::GetAgentLimits
                | Request::GetWorkspaceSettings
                | Request::GetRouting
                | Request::ProjectChanges { .. }
                | Request::FileDifference { .. }
                | Request::ListCheckpoints { .. }
        ),
    }
}

/// What stays with the window even where a tab may decide: who else gets in,
/// and what opens everything that was ever said.
pub(crate) fn is_the_windows_alone(request: &Request) -> bool {
    matches!(
        request,
        Request::WebPage { .. }
            | Request::Phones { .. }
            | Request::Bridge { .. }
            // What it opens runs before any card is shown.
            | Request::TrustFolder { .. }
            | Request::DistrustFolder { .. }
            | Request::ListTrustedFolders
            | Request::LocalApi { .. }
            // It takes keys, and opens a terminal of this computer.
            | Request::Container { .. }
            | Request::ExportBackupKey { .. }
            // They take everything that was said out of Phoenix.
            | Request::SetBackupRemote { .. }
            | Request::SendBackup { .. }
            | Request::ExportChats { .. }
            // Nobody speaks to a tab.
            | Request::AskNothing { .. }
    )
}
