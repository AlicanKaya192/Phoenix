//! Which letter is said when, as the Turkish voice wants to be told.

/// So many moments a word may take, and at least one.
const LONGEST_WORD: usize = 250;
/// A letter takes some time even where the model says none.
const SHORTEST_LETTER: f32 = 1e-4;

/// Where each letter and each moment stands. Places are counted in letters
/// from the beginning of the text.
#[derive(Debug, PartialEq)]
pub struct Timeline {
    pub words_of_letters: Vec<i64>,
    pub places_of_letters: Vec<f32>,
    pub words_of_moments: Vec<i64>,
    pub places_of_moments: Vec<f32>,
}

/// One word and the space after it.
struct Word {
    from: usize,
    to: usize,
    moments: usize,
}

impl Timeline {
    /// `lengths` says for each letter of `text` how many moments it takes.
    pub fn of(text: &[char], lengths: &[f32]) -> Self {
        let mut line = Self {
            words_of_letters: Vec::new(),
            places_of_letters: Vec::new(),
            words_of_moments: Vec::new(),
            places_of_moments: Vec::new(),
        };
        for (nth, word) in words(text, lengths).iter().enumerate() {
            let letters = (word.to - word.from) as f32;
            let lengths: Vec<f32> = lengths[word.from..word.to]
                .iter()
                .map(|it| it.max(SHORTEST_LETTER))
                .collect();
            let whole: f32 = lengths.iter().sum();
            let mut until = 0.0;
            for length in lengths {
                let middle = (until + length / 2.0) / whole;
                until += length;
                line.words_of_letters.push(nth as i64);
                line.places_of_letters
                    .push(word.from as f32 + middle * letters);
            }
            for moment in 0..word.moments {
                let share = moment as f32 / word.moments as f32;
                line.words_of_moments.push(nth as i64);
                line.places_of_moments
                    .push(word.from as f32 + share * letters);
            }
        }
        line
    }
}

fn words(text: &[char], lengths: &[f32]) -> Vec<Word> {
    let begins = (1..text.len()).filter(|at| text[*at] != ' ' && text[at - 1] == ' ');
    let starts: Vec<usize> = [0].into_iter().chain(begins).collect();
    let ends = starts.iter().skip(1).copied().chain([text.len()]);
    starts
        .iter()
        .zip(ends)
        .map(|(from, to)| Word {
            from: *from,
            to,
            moments: (lengths[*from..to].iter().sum::<f32>().round() as usize)
                .clamp(1, LONGEST_WORD),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_letter_and_moment_stands_in_its_word() {
        let text: Vec<char> = "ev al.".chars().collect();

        let line = Timeline::of(&text, &[1.0, 2.0, 1.0, 1.0, 0.5, 0.5]);

        assert_eq!(line.words_of_letters, [0, 0, 0, 1, 1, 1]);
        assert_eq!(
            line.places_of_letters,
            [0.375, 1.5, 2.625, 3.75, 4.875, 5.625]
        );
        assert_eq!(line.words_of_moments, [0, 0, 0, 0, 1, 1]);
        assert_eq!(line.places_of_moments, [0.0, 0.75, 1.5, 2.25, 3.0, 4.5]);
    }

    #[test]
    fn word_without_a_length_is_not_skipped_and_none_lasts_for_ever() {
        let text: Vec<char> = "a b".chars().collect();

        let line = Timeline::of(&text, &[0.0, 0.0, 9000.0]);

        assert_eq!(
            line.words_of_moments.iter().filter(|it| **it == 0).count(),
            1
        );
        assert_eq!(line.words_of_moments.len(), 1 + LONGEST_WORD);
        assert!(line.places_of_letters.iter().all(|it| it.is_finite()));
    }
}
