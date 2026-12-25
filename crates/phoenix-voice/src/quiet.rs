//! The quiet a voice leaves around a sentence, which nobody waits for.

/// What is no louder than this is not heard as speech. An "f" begins at twice
/// as much, and the quiet of the model is a tenth of it.
const QUIET: f32 = 0.001;

/// The sound without the quiet around it but for `before` and `after`
/// samples: a word begins and ends more softly than it is loud.
pub fn without_quiet_edges(sound: &[f32], before: usize, after: usize) -> &[f32] {
    let is_heard = |sample: &f32| sample.abs() > QUIET;
    let (Some(first), Some(last)) = (
        sound.iter().position(is_heard),
        sound.iter().rposition(is_heard),
    ) else {
        return &[];
    };
    let end = sound.len().min(last + 1 + after);
    &sound[first.saturating_sub(before)..end]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_quiet_at_the_edges_goes_and_a_little_of_it_stays() {
        let mut sound = vec![0.0005; 100];
        sound[40] = 0.2;
        // A pause between two words is theirs.
        sound[60] = -0.2;
        let heard = without_quiet_edges(&sound, 5, 10);
        assert_eq!((heard.len(), heard[5], heard[25]), (36, 0.2, -0.2));

        let whole = [0.5, 0.0, 0.5];
        assert_eq!(without_quiet_edges(&whole, 5, 10), whole);
        assert!(without_quiet_edges(&[0.0; 50], 5, 10).is_empty());
        assert!(without_quiet_edges(&[], 5, 10).is_empty());
    }
}
