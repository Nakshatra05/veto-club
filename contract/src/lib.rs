wit_bindgen::generate!({world:"veto-consensus",path:"wit",generate_all});
use exports::z::veto_consensus::contracts::{GenericInput, Guest};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
struct Request {
    prices: Vec<u32>,
    order: Vec<usize>,
    voters: Vec<Voter>,
    times: usize,
}
#[derive(Deserialize)]
struct Voter {
    scores: Vec<u8>,
    budget: Option<u32>,
    free: Vec<bool>,
}

fn tally(q: Request) -> Result<Value, String> {
    let n = q.prices.len();
    let mut order = q.order.clone();
    order.sort();
    if !(2..=10).contains(&n)
        || order != (0..n).collect::<Vec<_>>()
        || !(2..=30).contains(&q.voters.len())
        || q.times > 8
        || q.voters.iter().any(|v| {
            v.scores.len() != n || v.free.len() != q.times || v.scores.iter().any(|s| *s > 3)
        })
    {
        return Err("Invalid inputs".into());
    }
    let slot = (0..q.times).find(|&i| q.voters.iter().all(|v| v.free[i]));
    let mut plans = Vec::new();
    for (rank, &i) in q.order.iter().enumerate() {
        let mut low = 3;
        let mut total = 0;
        for v in &q.voters {
            let score = if v.budget.is_some_and(|b| q.prices[i] > b) {
                0
            } else {
                v.scores[i]
            };
            low = low.min(score);
            total += score;
        }
        if low > 0 {
            plans.push((3 - low, 90 - total, q.prices[i], rank, i))
        }
    }
    plans.sort();
    let reason = match plans.as_slice() {
        _ if q.times > 0 && slot.is_none() => "time",
        [] => "none",
        [_] => "only",
        [a, b, ..] if a.0 != b.0 => "floor",
        [a, b, ..] if a.1 != b.1 => "support",
        [a, b, ..] if a.2 != b.2 => "price",
        _ => "draw",
    };
    if reason == "time" {
        plans.clear()
    }
    Ok(
        json!({"winner":plans.first().map(|v|v.4),"backup":plans.get(1).map(|v|v.4),"reason":reason,"slot":slot}),
    )
}
struct Component;
impl Guest for Component {
    fn decide(req: GenericInput) -> Result<Vec<u8>, String> {
        let q: Request = serde_json::from_slice(&req.input.ok_or("Missing input")?)
            .map_err(|_| "Invalid request")?;
        serde_json::to_vec(&tally(q)?).map_err(|_| "Encoding failed".to_string())
    }
}
export!(Component);

#[test]
fn budget_and_time() {
    let v = |b, f| Voter {
        scores: vec![3, 2],
        budget: b,
        free: vec![f, true],
    };
    let q = Request {
        prices: vec![3000, 1000],
        order: vec![0, 1],
        voters: vec![v(None, true), v(Some(1500), false)],
        times: 2,
    };
    let r = tally(q).unwrap();
    assert_eq!(r["winner"], 1);
    assert_eq!(r["slot"], 1);
}
