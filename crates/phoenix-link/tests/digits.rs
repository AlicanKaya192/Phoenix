//! The number a person types, over the loopback interface.

use phoenix_link::{
    DeviceKey, Digits, Doorplate, Found, Line, PairingError, begin_pairing_with_digits,
    comparison_code, first_words, look_for_computers,
};
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};

const HERE: SocketAddrV4 = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 0);

async fn computer() -> (Line, SocketAddrV4) {
    let line = Line::listen(DeviceKey::generate(), HERE).await;
    let line = line.expect("a port is free");
    let bound = line.bound().expect("it listens");
    (line, bound)
}

fn digits(text: &str) -> Digits {
    text.parse().expect("eight digits")
}

/// What each end has come to when the phone types `typed`, and the computer
/// shows `shown`: the code to compare.
async fn type_digits(
    typed: &str,
    shown: Option<&str>,
) -> (Result<String, PairingError>, Result<String, PairingError>) {
    let (computer, bound) = computer().await;
    let phone = Line::for_calls(DeviceKey::generate()).await.expect("opens");
    let at_the_computer = async {
        let call = computer.next_call().await.expect("the line is open");
        let connection = call.await.expect("hands are shaken");
        let heard = first_words(&connection, &computer.id(), || shown.map(digits)).await;
        let code = heard.map(|(hello, ..)| {
            assert!(hello.has_proved_digits);
            comparison_code(&computer.id(), &connection.remote_id(), &hello.secret)
        });
        connection.closed().await;
        code
    };
    let typed = digits(typed);
    let at_the_phone = async {
        begin_pairing_with_digits(&phone, &typed, computer.id(), &[bound], "Telefon")
            .await
            .map(|pairing| pairing.code)
    };
    tokio::join!(at_the_computer, at_the_phone)
}

#[tokio::test]
async fn right_digits_give_both_screens_the_same_code() {
    let (here, there) = type_digits("04829137", Some("04829137")).await;
    assert_eq!(here.expect("proved"), there.expect("begun"));
}

#[tokio::test]
async fn wrong_digits_and_digits_nobody_shows_are_told_apart_from_silence() {
    for shown in [Some("04829138"), None] {
        let (here, there) = type_digits("04829137", shown).await;
        assert!(matches!(here, Err(PairingError::OtherDigits)), "{shown:?}");
        assert!(matches!(there, Err(PairingError::OtherDigits)), "{shown:?}");
    }
}

#[tokio::test]
async fn computer_is_found_only_while_it_shows_a_code() {
    for is_shown in [true, false] {
        let (computer, bound) = computer().await;
        let doorplate = Doorplate::hang(HERE, computer.id(), move || is_shown.then(|| vec![bound]))
            .await
            .expect("a port is free");
        let SocketAddr::V4(door) = doorplate.bound() else {
            panic!("it answers at another place than told");
        };
        let nobody = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 9);
        let found = look_for_computers(&[nobody, door]).await.expect("asked");
        let here = Found {
            computer: computer.id(),
            addresses: vec![bound],
        };
        assert_eq!(found, if is_shown { vec![here] } else { Vec::new() });
    }
}
