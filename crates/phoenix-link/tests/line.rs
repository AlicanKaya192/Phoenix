//! Two ends in one process, on the loopback interface: the system's firewall
//! is not asked, and nobody else can call.

use phoenix_link::{
    DeviceKey, Invitation, LONGEST_FRAME, Line, PAIR, Paired, Secret, TALK, Verdict, begin_pairing,
    comparison_code, first_words, read_frame, write_frame,
};
use std::net::{Ipv4Addr, SocketAddrV4};

const HERE: SocketAddrV4 = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 0);

async fn computer() -> (Line, SocketAddrV4) {
    let line = Line::listen(DeviceKey::generate(), HERE)
        .await
        .expect("a port is free");
    let bound = line.bound().expect("it listens");
    (line, bound)
}

#[tokio::test]
async fn both_screens_show_the_same_code_and_the_computer_has_the_last_word() {
    let (computer, bound) = computer().await;
    let invitation = Invitation {
        computer: computer.id(),
        secret: Secret::new().expect("random bytes"),
        addresses: vec![bound],
    };
    let shown: Invitation = invitation.to_string().parse().expect("it is whole");
    let phone = Line::for_calls(DeviceKey::generate()).await.expect("opens");

    let at_the_computer = async {
        let call = computer.next_call().await.expect("the line is open");
        let connection = call.await.expect("hands are shaken");
        assert_eq!(connection.alpn(), PAIR);
        let heard = first_words(&connection, &computer.id(), || None).await;
        let (hello, mut send, mut receive) = heard.expect("it speaks");
        assert!(!hello.has_proved_digits);
        assert!(hello.secret.is(&invitation.secret));
        assert_eq!(hello.name, "Telefon");
        let code = comparison_code(&computer.id(), &connection.remote_id(), &hello.secret);
        let verdict: Verdict = read_frame(&mut receive, 100).await.expect("the user spoke");
        assert_eq!(verdict, Verdict::Same);
        let answer = Paired::Yes {
            computer: "Bilgisayar".to_owned(),
        };
        write_frame(&mut send, &answer).await.expect("sent");
        connection.closed().await;
        code
    };
    let at_the_phone = async {
        let pairing = begin_pairing(&phone, &shown, "Telefon")
            .await
            .expect("begun");
        let code = pairing.code.clone();
        let answer = pairing.finish(Verdict::Same).await.expect("answered");
        assert!(matches!(answer, Paired::Yes { computer } if computer == "Bilgisayar"));
        code
    };
    let (there, here) = tokio::join!(at_the_computer, at_the_phone);
    assert_eq!(there, here);
}

#[tokio::test]
async fn another_computer_at_the_same_place_cannot_answer_for_it() {
    let (_impostor, bound) = computer().await;
    let real = DeviceKey::generate().public();
    let phone = Line::for_calls(DeviceKey::generate()).await.expect("opens");
    assert!(phone.call(real, &[bound], TALK).await.is_err());
}

#[tokio::test]
async fn message_that_says_it_is_too_long_is_not_waited_for() {
    let (computer, bound) = computer().await;
    let phone = Line::for_calls(DeviceKey::generate()).await.expect("opens");
    let id = computer.id();
    let calling = async {
        let connection = phone.call(id, &[bound], TALK).await.expect("answers");
        let (mut send, _receive) = connection.open_bi().await.expect("opens");
        let length = u32::try_from(LONGEST_FRAME + 1).expect("fits");
        send.write_all(&length.to_be_bytes()).await.expect("sent");
        connection.closed().await;
    };
    let answering = async {
        let call = computer.next_call().await.expect("the line is open");
        let connection = call.await.expect("hands are shaken");
        let (_send, mut receive) = connection.accept_bi().await.expect("opens");
        let heard = read_frame::<String>(&mut receive, LONGEST_FRAME).await;
        assert!(heard.is_err());
        connection.close(0_u32.into(), b"");
    };
    tokio::join!(calling, answering);
}

#[tokio::test]
async fn computer_that_was_away_is_reached_where_it_was() {
    let key = DeviceKey::generate();
    let first = Line::listen(key.clone(), HERE).await.expect("it listens");
    let place = [first.bound().expect("a port")];
    first.close().await;
    // Its port is free only then.
    drop(first);
    let phone = Line::for_calls(DeviceKey::generate()).await.expect("opens");
    let gone = phone.call(key.public(), &place, TALK).await;
    assert!(gone.is_err(), "nobody is there");

    let back = Line::listen(key.clone(), place[0])
        .await
        .expect("it is back");
    // What is left of the call that was given up may come first.
    let hearing = async {
        loop {
            if let Some(heard) = back.next_call().await.expect("a call").await {
                return heard;
            }
        }
    };
    let (called, _heard) = tokio::join!(phone.call(key.public(), &place, TALK), hearing);
    assert!(called.is_ok(), "{:?}", called.err());
}
