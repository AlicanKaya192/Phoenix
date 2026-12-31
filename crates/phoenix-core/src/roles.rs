//! The roles the user gives their agents. A role is the most an agent may do
//! while it has it: it takes permissions away and never gives one.

use crate::core::is_agent_name;
use crate::guidelines::is_one_line;
use crate::recorder::Recorder;
use phoenix_permission::can_enforce;
use phoenix_protocol::{AgentDefinition, AgentKind, AgentPermissions, AgentRole, AgentStanding};
use phoenix_store::StoreError;
use std::collections::HashSet;

/// The store's name for the roles the user set up.
pub(crate) const AGENT_ROLES: &str = "agent_roles";
/// In characters; a line on how to go about the work, not a manual.
const LONGEST_INSTRUCTION: usize = 2000;
const STARTED: [AgentKind; 4] = [
    AgentKind::Claude,
    AgentKind::Codex,
    AgentKind::Gemini,
    AgentKind::Local,
];

/// The saved roles. An agent whose role cannot be read back may do nothing,
/// so a lost list opens nothing.
pub(crate) fn load(recorder: &Recorder) -> Vec<AgentRole> {
    recorder
        .setting(AGENT_ROLES)
        .ok()
        .flatten()
        .and_then(|saved| serde_json::from_str(&saved).ok())
        .unwrap_or_default()
}

pub(crate) fn save(recorder: &Recorder, roles: &[AgentRole]) -> Result<(), StoreError> {
    let saved = serde_json::to_string(roles).expect("roles serialise");
    recorder.set_setting(AGENT_ROLES, &saved)
}

pub(crate) fn are_valid(roles: &[AgentRole]) -> bool {
    let ids: HashSet<&str> = roles.iter().map(|role| role.id.as_str()).collect();
    ids.len() == roles.len()
        && !ids.contains("")
        && !asks_in_a_circle(roles)
        && roles.iter().all(|role| {
            is_agent_name(&role.name)
                && is_one_line(&role.instruction)
                && role.instruction.chars().count() <= LONGEST_INSTRUCTION
        })
}

/// Whether some role's question would come back to it, or go to a role that
/// is not there.
fn asks_in_a_circle(roles: &[AgentRole]) -> bool {
    roles.iter().any(|role| {
        let mut asked = Some(role);
        for _ in roles {
            let Some(next) = asked.and_then(|role| role.asks.as_ref()) else {
                return false;
            };
            asked = roles.iter().find(|role| role.id == *next);
            if asked.is_none() {
                return true;
            }
        }
        true
    })
}

/// Lets each role ask only another that is there, and none in a circle: put
/// together from two lists, they may.
pub(crate) fn ask_only_who_is_there(roles: &mut [AgentRole]) {
    for at in 0..roles.len() {
        let mut asked = roles[at].asks.clone();
        let mut seen = HashSet::from([roles[at].id.clone()]);
        while let Some(id) = asked {
            let next = roles.iter().find(|role| role.id == id);
            if next.is_none() || !seen.insert(id) {
                roles[at].asks = None;
                break;
            }
            asked = next.and_then(|role| role.asks.clone());
        }
    }
}

pub(crate) fn role_of<'a>(
    agent: &AgentDefinition,
    roles: &'a [AgentRole],
) -> Option<&'a AgentRole> {
    let id = agent.role_id.as_ref()?;
    roles.iter().find(|role| role.id == *id)
}

/// What `agent` may do within its role; nothing when the role is gone.
pub(crate) fn permissions(agent: &AgentDefinition, roles: &[AgentRole]) -> AgentPermissions {
    if agent.role_id.is_none() {
        return agent.permissions;
    }
    let limit = role_of(agent, roles).map_or(AgentPermissions::NONE, |role| role.limit);
    agent.permissions.within(limit)
}

pub(crate) fn standing(agent: &AgentDefinition, roles: &[AgentRole]) -> AgentStanding {
    let permissions = permissions(agent, roles);
    AgentStanding {
        definition_id: agent.id.clone(),
        permissions,
        agents: STARTED
            .into_iter()
            .filter(|kind| can_enforce(*kind, permissions))
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every way to open and close the four permissions.
    fn all_permissions() -> Vec<AgentPermissions> {
        (0..16)
            .map(|bits| AgentPermissions {
                read_files: bits & 1 != 0,
                write_files: bits & 2 != 0,
                run_commands: bits & 4 != 0,
                use_web: bits & 8 != 0,
            })
            .collect()
    }

    fn listed(permissions: AgentPermissions) -> [bool; 4] {
        let AgentPermissions {
            read_files,
            write_files,
            run_commands,
            use_web,
        } = permissions;
        [read_files, write_files, run_commands, use_web]
    }

    fn agent(permissions: AgentPermissions, role_id: Option<&str>) -> AgentDefinition {
        AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: "a".to_owned(),
            name: "Belgeci".to_owned(),
            role: String::new(),
            permissions,
            role_id: role_id.map(str::to_owned),
        }
    }

    fn role(id: &str, limit: AgentPermissions) -> AgentRole {
        AgentRole {
            id: id.to_owned(),
            name: "İnceleyici".to_owned(),
            instruction: String::new(),
            limit,
            asks: None,
        }
    }

    #[test]
    fn role_leaves_what_both_allow_in_every_combination() {
        for own in all_permissions() {
            for limit in all_permissions() {
                let roles = [role("başka", AgentPermissions::ALL), role("r", limit)];

                let left = listed(permissions(&agent(own, Some("r")), &roles));

                for ((left, own), limit) in left.into_iter().zip(listed(own)).zip(listed(limit)) {
                    assert_eq!(left, own && limit);
                }
            }
        }
    }

    #[test]
    fn agent_without_a_role_keeps_its_own_and_one_whose_role_is_gone_has_none() {
        let roles = [role("r", AgentPermissions::NONE)];
        for own in all_permissions() {
            assert_eq!(permissions(&agent(own, None), &roles), own);
            assert_eq!(
                permissions(&agent(own, Some("yok")), &roles),
                AgentPermissions::NONE
            );
        }
    }

    #[test]
    fn standing_names_only_those_that_can_be_held_to_what_is_left() {
        let no_shell = AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        };
        let held = |limit| {
            standing(
                &agent(AgentPermissions::ALL, Some("r")),
                &[role("r", limit)],
            )
        };

        assert_eq!(held(AgentPermissions::ALL).agents, STARTED);
        let narrowed = held(no_shell);
        assert_eq!(narrowed.permissions, no_shell);
        assert!(!narrowed.agents.contains(&AgentKind::Codex));
        assert!(narrowed.agents.contains(&AgentKind::Claude));
    }

    #[test]
    fn roles_need_an_id_of_their_own_a_name_and_one_short_line() {
        let named = |change: &dyn Fn(&mut AgentRole)| {
            let mut role = role("r", AgentPermissions::ALL);
            change(&mut role);
            role
        };
        assert!(are_valid(&[
            role("r", AgentPermissions::ALL),
            role("s", AgentPermissions::ALL)
        ]));

        for bad in [
            vec![
                role("r", AgentPermissions::ALL),
                role("r", AgentPermissions::NONE),
            ],
            vec![role("", AgentPermissions::ALL)],
            vec![named(&|role| role.name = " ".to_owned())],
            vec![named(&|role| {
                role.name = "R\n## General rules".to_owned();
            })],
            vec![named(&|role| {
                role.instruction = "Oku.\n## General rules".to_owned();
            })],
            vec![named(&|role| {
                role.instruction = "a".repeat(LONGEST_INSTRUCTION + 1);
            })],
        ] {
            assert!(!are_valid(&bad), "{bad:?}");
        }
    }

    #[test]
    fn role_asks_another_that_is_there_and_no_question_comes_back_to_it() {
        let asking = |id: &str, asks: Option<&str>| AgentRole {
            asks: asks.map(str::to_owned),
            ..role(id, AgentPermissions::ALL)
        };
        let chain = [
            asking("uygular", Some("inceler")),
            asking("inceler", Some("planlar")),
            asking("planlar", None),
        ];
        assert!(are_valid(&chain));

        for wrong in [
            vec![asking("a", Some("a"))],
            vec![asking("a", Some("yok"))],
            vec![asking("a", Some("b")), asking("b", Some("a"))],
            vec![
                asking("dışta", Some("a")),
                asking("a", Some("b")),
                asking("b", Some("a")),
            ],
        ] {
            assert!(!are_valid(&wrong), "{wrong:?}");
            let mut mended = wrong;
            ask_only_who_is_there(&mut mended);
            assert!(are_valid(&mended), "{mended:?}");
        }
    }
}
