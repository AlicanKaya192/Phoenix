//! Running an agent's CLI in a Docker container that has no network.
//!
//! The container's only way out is the standard output of its first process:
//! what a program in there opens to a port of the container comes here as a
//! stream, and [`gate`] decides about each one. So nothing listens on this
//! computer, and there is no address a program could try past the list.
//!
//! A container is not a machine of its own: it shares its kernel with the
//! other containers, and the agent writes to the project folder. The window
//! says so.

mod address;
mod docker;
mod frame;
mod gate;
mod image;
mod model;
mod mounts;
mod running;

pub use address::host_name;
pub use docker::{Docker, DockerState};
pub use gate::{Helper, Rules};
pub use image::{Cli, STATE_FOLDER};
pub use model::{ModelApi, ModelKey};
pub use mounts::{inside, outside};
pub use running::{BoxConfig, BoxError, Note, RunningBox, SignIn, conversations_volume};
