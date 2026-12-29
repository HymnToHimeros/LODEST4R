//! Every listener there is, by the name the app calls it. They are parts of LODEST4R's own program. When one is needed, the program
//! starts itself once more with `hear` as its first word, and only that second one gets administrator rights.

use lodest4r_ear::Game;

pub use lodest4r_ear::{COPY, PLACE, SOMEBODY_ELSE, TASK};

fn game(name: &str) -> Option<Game> {
    Some(match name {
        "traffic" => lodest4r_traffic::GAME,
        "trafficstarrail" => lodest4r_trafficstarrail::GAME,
        "trafficzenless" => lodest4r_trafficzenless::GAME,
        _ => return None,
    })
}

pub fn knows(name: &str) -> bool { game(name).is_some() }

/// What the program does instead of opening its window. `version` says which listeners these are.
pub fn run(args: &[String], version: &str) -> i32 { lodest4r_ear::run(args, game, version) }

#[test]
fn knows_its_listeners_and_nothing_else() {
    assert!(["traffic", "trafficstarrail", "trafficzenless"].iter().all(|n| knows(n)));
    assert!(["", "../x", "Traffic", "traffic "].iter().all(|n| !knows(n)));
}
