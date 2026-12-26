use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};

const LEAF: &str = "ad: denetim\nparametreler:\n  dosya: a.py\nadimlar:\n  - ajan: X\n    gorev: \"{dosya} bak\"\n    komut: \"mypy {dosya}\"\n";
const TOP: &str = "ad: ust\nparametreler:\n  dosya: b.py\nadimlar:\n  - tarif: denetim\n";

struct Bench {
    recipes: Recipes,
    dir: PathBuf,
}

fn opened(dir: PathBuf) -> Bench {
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let mut recipes = Recipes::new(Arc::new(Recorder::new(store)));
    recipes.keep_in(dir.join("tarifler"));
    Bench { recipes, dir }
}

fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    opened(phoenix_testkit::fresh_dir(
        &root.to_string_lossy(),
        &format!("tarif-{name}"),
    ))
}

impl Bench {
    fn file(&self, name: &str) -> PathBuf {
        self.dir.join("tarifler").join(format!("{name}{ENDING}"))
    }

    fn recipe(&self, name: &str) -> Recipe {
        let mut all = self.recipes.all().into_iter();
        all.find(|recipe| recipe.name == name).expect("it is there")
    }

    fn approve(&self, name: &str) {
        let shown = self.recipe(name).fingerprint;
        self.recipes.approve(name, &shown).expect("it is approved");
    }

    fn plan(&self, name: &str, values: &[(&str, &str)]) -> Result<Vec<Work>, NoPlan> {
        self.recipes.plan(&RecipeUse {
            name: name.to_owned(),
            values: values
                .iter()
                .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
                .collect(),
        })
    }
}

fn refusal(done: Result<(), RecipeFault>) -> RecipeRefusal {
    match done.expect_err("it is refused") {
        RecipeFault::Refused(refusal) => refusal,
        RecipeFault::Store(failure) => panic!("{failure}"),
    }
}

#[test]
fn imported_recipe_runs_only_once_all_of_it_is_approved() {
    let bench = bench("onay");
    bench.recipes.import(TOP).expect("it is written");
    bench.recipes.import(LEAF).expect("it is written");

    assert_eq!(bench.plan("ust", &[]), Err(NoPlan::NotApproved));
    bench.approve("ust");
    assert_eq!(
        bench.plan("ust", &[]),
        Err(NoPlan::NotApproved),
        "the one it calls is not approved"
    );
    bench.approve("denetim");
    let steps = bench.plan("ust", &[("dosya", "c.py")]).expect("it runs");
    assert_eq!(steps[0].values, [("dosya".to_owned(), "c.py".to_owned())]);

    let changed = LEAF.replace("mypy", "rm -rf .;");
    fs::write(bench.file("denetim"), changed).expect("it is changed");
    assert!(!bench.recipe("denetim").approved);
    assert_eq!(bench.plan("ust", &[]), Err(NoPlan::NotApproved));
}

#[test]
fn approval_is_of_what_the_user_saw_and_stays_after_closing() {
    let bench = bench("iz");
    bench.recipes.import(LEAF).expect("it is written");
    let shown = bench.recipe("denetim").fingerprint;
    let changed = LEAF.replace("mypy", "ruff");
    bench.recipes.import(&changed).expect("it takes its place");
    assert_eq!(
        refusal(bench.recipes.approve("denetim", &shown)),
        RecipeRefusal::HasChanged
    );
    bench.approve("denetim");

    let Bench { recipes, dir } = bench;
    drop(recipes);
    let bench = opened(dir);
    assert!(bench.recipe("denetim").approved);
    assert_eq!(bench.plan("denetim", &[]).unwrap().len(), 1);
}

#[test]
fn preview_keeps_nothing_and_names_what_is_wrong() {
    let bench = bench("onizleme");
    let (recipe, replaces) = bench.recipes.preview(TOP).expect("it is shown");
    assert!(!replaces && !recipe.approved);
    assert_eq!(
        recipe.problem,
        Some(RecipeProblem::MissingRecipe {
            name: "denetim".to_owned()
        })
    );
    assert!(bench.recipes.all().is_empty());

    bench.recipes.import(LEAF).expect("it is written");
    let (recipe, _) = bench.recipes.preview(TOP).expect("it is shown");
    assert_eq!((recipe.step_count, recipe.depth), (1, 2));
    assert_eq!(recipe.problem, None);
    assert!(bench.recipes.preview(LEAF).unwrap().1);

    let (broken, _) = bench.recipes.preview("ad: a\nbozuk\n").unwrap();
    assert_eq!(broken.problem, Some(RecipeProblem::Unreadable { line: 2 }));
}

#[test]
fn file_that_could_do_harm_by_its_name_or_its_words_is_not_kept() {
    let bench = bench("ret");
    let named = |name: &str| LEAF.replace("denetim", name);
    for name in ["../kacak", "Buyuk", "con", "a b", "a/b", "C:x", ""] {
        let quoted = format!("\"{name}\"");
        assert_eq!(
            bench.recipes.import(&named(&quoted)),
            Err(RecipeRefusal::BadName),
            "{name}"
        );
    }
    assert_eq!(
        bench.recipes.import("ad: a\nx"),
        Err(RecipeRefusal::Unreadable)
    );
    let key = format!("ghp_{}", "a1B2".repeat(9));
    assert_eq!(
        bench.recipes.import(&LEAF.replace("bak", &key)),
        Err(RecipeRefusal::HoldsSecret)
    );
    assert_eq!(
        bench
            .recipes
            .import(&format!("{LEAF}#{}", "x".repeat(LARGEST_RECIPE))),
        Err(RecipeRefusal::TooLong)
    );
    assert!(bench.recipes.all().is_empty());
}

#[test]
fn file_that_goes_by_another_name_than_its_recipe_does_not_run() {
    let bench = bench("ad");
    bench.recipes.import(LEAF).expect("it is written");
    bench.approve("denetim");
    fs::rename(bench.file("denetim"), bench.file("baska")).expect("it is moved");
    bench.approve("baska");
    let problem = RecipeProblem::Unreadable { line: 1 };
    assert_eq!(bench.recipe("baska").problem, Some(problem.clone()));
    assert_eq!(bench.plan("baska", &[]), Err(NoPlan::Problem(problem)));
}

#[test]
fn removed_recipe_is_moved_and_its_approval_goes() {
    let bench = bench("kaldir");
    bench.recipes.import(LEAF).expect("it is written");
    bench.approve("denetim");
    bench.recipes.remove("denetim").expect("it goes");
    assert!(bench.recipes.all().is_empty());
    let aside = fs::read_dir(bench.dir.join("tarifler/kaldirilan")).unwrap();
    assert_eq!(aside.count(), 1, "the file is kept");

    bench.recipes.import(LEAF).expect("it is written");
    assert!(!bench.recipe("denetim").approved);
    assert_eq!(
        refusal(bench.recipes.remove("yok")),
        RecipeRefusal::NoSuchRecipe
    );
}

#[test]
fn depth_the_user_sets_holds_for_every_plan() {
    let bench = bench("derinlik");
    for text in [TOP, LEAF] {
        bench.recipes.import(text).expect("it is written");
    }
    bench.approve("ust");
    bench.approve("denetim");
    bench.recipes.set_depth(1).expect("it is kept");
    assert_eq!(
        bench.plan("ust", &[]),
        Err(NoPlan::Problem(RecipeProblem::TooDeep))
    );
    assert_eq!(bench.recipe("ust").problem, Some(RecipeProblem::TooDeep));
    for depth in [0, MOST_RECIPE_DEPTH + 1] {
        assert_eq!(
            refusal(bench.recipes.set_depth(depth)),
            RecipeRefusal::BadDepth
        );
    }
}

#[test]
fn value_the_recipe_has_no_name_for_is_refused() {
    let bench = bench("deger");
    bench.recipes.import(LEAF).expect("it is written");
    bench.approve("denetim");
    assert_eq!(
        bench.plan("denetim", &[("dosyaa", "x")]),
        Err(NoPlan::NoSuchValue)
    );
}

#[test]
fn approvals_that_cannot_be_read_are_none_and_are_kept_beside() {
    let bench = bench("okunamayan");
    bench.recipes.import(LEAF).expect("it is written");
    bench.approve("denetim");
    let saved = r#"{"approved":["of a newer Phoenix"]}"#;
    let recorder = &bench.recipes.recorder;
    recorder.set_setting(RECIPES, saved).expect("saved");
    let Bench { recipes, dir } = bench;
    drop(recipes);

    let bench = opened(dir);

    assert_eq!(bench.plan("denetim", &[]), Err(NoPlan::NotApproved));
    bench.approve("denetim");
    let beside = bench.recipes.recorder.kept_beside(RECIPES);
    assert_eq!(beside.as_deref(), Some(saved));
}
