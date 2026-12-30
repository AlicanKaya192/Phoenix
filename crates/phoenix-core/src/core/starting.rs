//! The one place where a session's agent is started, for the first time or
//! again.

use super::{Core, CoreError, Shared};
use crate::agent::{AgentLauncher, LaunchRequest};
use crate::folder_trust::{FolderTrust, TrustFault};
use phoenix_protocol::UntrustedFolder;

impl From<UntrustedFolder> for CoreError {
    fn from(folder: UntrustedFolder) -> Self {
        Self::FolderNotTrusted(Box::new(folder))
    }
}

impl From<TrustFault> for CoreError {
    fn from(fault: TrustFault) -> Self {
        match fault {
            TrustFault::Changed(folder) => folder.into(),
            TrustFault::NothingThere => Self::NothingToTrust,
            TrustFault::Store(failure) => Self::Store(failure),
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    /// The folders whose files the user trusts to set an agent up.
    pub fn folder_trust(&self) -> &FolderTrust {
        &self.shared.folder_trust
    }
}

impl Shared {
    /// Starts the agent, unless its folder has files it would obey before the
    /// user is asked about anything and that they have not said to trust.
    pub(crate) async fn start_agent<L: AgentLauncher>(
        &self,
        launcher: &L,
        request: &LaunchRequest,
    ) -> Result<L::Session, CoreError> {
        if let Some(folder) = self.folder_trust.missing_for(&request.cwd) {
            return Err(folder.into());
        }
        let started = launcher.launch(request).await;
        started.map_err(CoreError::AgentNotReady)
    }
}
