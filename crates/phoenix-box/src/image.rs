//! The image an agent's CLI runs from. Phoenix ships none: the user's own
//! Docker makes it when they press for it, with the CLI as its maker
//! publishes it.

/// How the images and volumes of Phoenix's containers begin.
pub(crate) const PREFIX: &str = "phoenix-agent-";
/// Where a CLI keeps its settings, its sign-in and its conversations.
pub const STATE_FOLDER: &str = "/state";
/// The user the agent works as.
pub(crate) const USER: u32 = 10_001;
const SCRIPT: &str = include_str!("box.mjs");
/// The mark that ends the script within the recipe; no line of it is this.
const SCRIPT_END: &str = "PHOENIX_BOX_END";

/// A CLI that can run in a container.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Cli {
    pub name: &'static str,
    /// What `npm` calls it.
    pub package: &'static str,
    /// Where in its state folder the conversations are.
    pub conversations: &'static str,
    /// The variable that tells it where its state folder is.
    pub(crate) state_variable: &'static str,
}

impl Cli {
    pub const CLAUDE: Self = Self {
        name: "claude",
        package: "@anthropic-ai/claude-code",
        conversations: "projects",
        state_variable: "CLAUDE_CONFIG_DIR",
    };
    pub const CODEX: Self = Self {
        name: "codex",
        package: "@openai/codex",
        conversations: "sessions",
        state_variable: "CODEX_HOME",
    };

    /// What `docker build` makes the image from: this CLI in this version,
    /// and Phoenix's side of the tunnel.
    pub fn recipe(self, version: &str) -> String {
        let Self {
            package,
            conversations,
            ..
        } = self;
        // Git may have given the file this computer's line ends.
        let script = SCRIPT.replace('\r', "");
        format!(
            "FROM node:22-slim\n\
             RUN apt-get update \
             && apt-get install -y --no-install-recommends ca-certificates git ripgrep \
             && rm -rf /var/lib/apt/lists/*\n\
             RUN npm install --global {package}@{version} && npm cache clean --force\n\
             RUN useradd --create-home --uid {USER} agent \
             && mkdir -p {STATE_FOLDER}/{conversations} \
             && chown -R agent {STATE_FOLDER} && chmod -R 0777 {STATE_FOLDER}\n\
             COPY <<'{SCRIPT_END}' /phoenix/box.mjs\n\
             {script}{SCRIPT_END}\n\
             USER agent\n"
        )
    }

    /// The image of that recipe. Another recipe has another name, so one of
    /// an older Phoenix is never taken for it.
    pub fn image(self, version: &str) -> String {
        let mark = mark(self.recipe(version).as_bytes());
        format!("{PREFIX}{}:{version}-{mark:016x}", self.name)
    }
}

/// The same for the same bytes, whatever Phoenix this is (FNV-1a).
pub(crate) fn mark(bytes: &[u8]) -> u64 {
    const START: u64 = 0xcbf2_9ce4_8422_2325;
    const STEP: u64 = 0x0000_0100_0000_01b3;
    bytes.iter().fold(START, |mark, byte| {
        (mark ^ u64::from(*byte)).wrapping_mul(STEP)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recipe_holds_the_cli_in_its_version_and_the_whole_script() {
        let recipe = Cli::CLAUDE.recipe("2.1.332");
        assert!(recipe.contains("@anthropic-ai/claude-code@2.1.332 "));
        assert!(recipe.contains(&SCRIPT.replace('\r', "")));
        assert!(!SCRIPT.contains(SCRIPT_END) && SCRIPT.ends_with('\n'));
        assert!(
            !recipe.contains('\r'),
            "the image's shell reads no such end"
        );
        assert!(recipe.ends_with("USER agent\n"));
    }

    #[test]
    fn image_of_another_recipe_has_another_name() {
        let name = Cli::CLAUDE.image("2.1.332");
        assert_eq!(name, Cli::CLAUDE.image("2.1.332"));
        assert_ne!(name, Cli::CLAUDE.image("2.1.333"));
        assert!(name.starts_with("phoenix-agent-claude:2.1.332-"), "{name}");
        // A value worked out elsewhere: the name must not change by itself.
        assert_eq!(mark(b"a"), 0xaf63_dc4c_8601_ec8c);
    }
}
