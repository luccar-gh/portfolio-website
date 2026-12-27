//! Small filters over the streamed answer. Each works piece by piece, because a tag or
//! a dash can arrive split across two pieces.

const OPEN: &str = "<think>";
const CLOSE: &str = "</think>";

#[derive(Default)]
enum Phase {
    #[default]
    Start,
    Thinking,
    Answer,
}

/// Drops a `<think>…</think>` block at the start of an answer. Some open models put
/// their reasoning in the content when the provider does not separate it.
#[derive(Default)]
pub struct ThinkFilter {
    phase: Phase,
    held: String,
}

impl ThinkFilter {
    pub fn push(&mut self, piece: &str) -> Option<String> {
        match self.phase {
            Phase::Answer => Some(piece.to_owned()),
            Phase::Start => {
                self.held.push_str(piece);
                let text = self.held.trim_start();
                if text.is_empty() || (OPEN.starts_with(text) && text != OPEN) {
                    // still blank, or could still become "<think>"
                    return None;
                }
                if let Some(rest) = text.strip_prefix(OPEN) {
                    let rest = rest.to_owned();
                    self.held.clear();
                    self.phase = Phase::Thinking;
                    return self.push(&rest);
                }
                let text = text.to_owned();
                self.held.clear();
                self.phase = Phase::Answer;
                Some(text)
            }
            Phase::Thinking => {
                self.held.push_str(piece);
                if let Some(i) = self.held.find(CLOSE) {
                    let rest = self.held[i + CLOSE.len()..].to_owned();
                    self.held.clear();
                    self.phase = Phase::Start;
                    return self.push(&rest);
                }
                // keep only a tail that could hold the start of "</think>"
                if self.held.len() > 256 {
                    let mut cut = self.held.len() - CLOSE.len();
                    while !self.held.is_char_boundary(cut) {
                        cut -= 1;
                    }
                    self.held.drain(..cut);
                }
                None
            }
        }
    }

    /// What is still held when the stream ends: text that only looked like a tag.
    pub fn finish(&mut self) -> Option<String> {
        let held = std::mem::take(&mut self.held);
        match self.phase {
            Phase::Start => Some(held.trim().to_owned()).filter(|t| !t.is_empty()),
            _ => None,
        }
    }
}

/// Turns em dashes into commas, for the site's copy rule. En dashes are left alone,
/// since they also join numbers. One trailing space is held back, so a dash at the
/// start of the next piece still gets the right spacing.
#[derive(Default)]
pub struct Prose {
    held_space: bool,
}

impl Prose {
    pub fn push(&mut self, piece: &str) -> String {
        let mut text = String::with_capacity(piece.len() + 1);
        if self.held_space && !piece.starts_with(char::is_whitespace) {
            text.push(' ');
        }
        text.push_str(piece);
        let mut text = text
            .replace(" — ", ", ")
            .replace(" —", ", ")
            .replace("— ", ", ")
            .replace('—', ", ");
        self.held_space = text.ends_with(' ');
        if self.held_space {
            text.pop();
        }
        text
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn think(pieces: &[&str]) -> String {
        let mut f = ThinkFilter::default();
        let mut out: String = pieces.iter().filter_map(|p| f.push(p)).collect();
        out.extend(f.finish());
        out
    }

    fn prose(pieces: &[&str]) -> String {
        let mut p = Prose::default();
        pieces.iter().map(|s| p.push(s)).collect()
    }

    #[test]
    fn passes_a_plain_answer_and_trims_its_start() {
        assert_eq!(
            think(&["\n\nHe is ", "a design engineer."]),
            "He is a design engineer."
        );
        assert_eq!(think(&["<b>bold</b> start"]), "<b>bold</b> start");
        assert_eq!(think(&["<thi"]), "<thi");
    }

    #[test]
    fn drops_a_think_block_split_across_pieces() {
        assert_eq!(
            think(&[
                "<thi",
                "nk>The user asks",
                " about work.</th",
                "ink>\n\nHe works",
                " at MAP."
            ]),
            "He works at MAP."
        );
        assert_eq!(
            think(&["<think>", "long ".repeat(200).as_str(), "</think>", "Yes."]),
            "Yes."
        );
        assert_eq!(think(&["<think>never closed"]), "");
    }

    #[test]
    fn keeps_a_later_mention_of_the_tag() {
        assert_eq!(think(&["Use ", "<think> tags"]), "Use <think> tags");
    }

    #[test]
    fn turns_em_dashes_into_commas() {
        assert_eq!(prose(&["Design — and code"]), "Design, and code");
        assert_eq!(prose(&["Design—code"]), "Design, code");
        assert_eq!(prose(&["Design ", "— code"]), "Design, code");
        assert_eq!(prose(&["Design —", " code"]), "Design, code");
        assert_eq!(prose(&["Design ", "—", " code"]), "Design, code");
        assert_eq!(prose(&["2023 – 24 stays"]), "2023 – 24 stays");
        assert_eq!(prose(&["Hi ", "there"]), "Hi there");
        assert_eq!(prose(&[" leading"]), " leading");
    }
}
