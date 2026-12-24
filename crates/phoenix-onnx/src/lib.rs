//! Runs models with the part of Windows that is made for it, on the graphics
//! card where there is a good one.

#[cfg(windows)]
mod graphics;
#[cfg(windows)]
mod runtime;

#[cfg(windows)]
pub use graphics::Card;
#[cfg(windows)]
pub use runtime::{Floats, Model, On, Runtime, Tensor, Value};
