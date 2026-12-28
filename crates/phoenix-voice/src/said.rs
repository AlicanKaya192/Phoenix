/// A piece of text as it is heard.
#[derive(Debug, Clone, PartialEq)]
pub struct Said {
    pub samples: Vec<f32>,
    /// So many of them are one second.
    pub rate: usize,
}
