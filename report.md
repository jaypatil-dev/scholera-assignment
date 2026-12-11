# Should we turn on the AI grader?
 
**My call:** No, not tomorrow as an autograder. Yes as a professor-reviewed draft. It gets 75% exact on held-out test (86% excluding three likely-mislabeled answers), which is good enough to assist a professor and not good enough to grade unsupervised. Turn it on for real when the conditions under "What would need to be true first" are met.
 
## How I measured
- Model `gemini-3.5-flash-lite`. The 60 answers are split 24 dev / 12 validation / 24 test, stratified by question and score (`src/split.ts`). I tuned on dev, checked changes on validation, and ran test once at the end.
- "Agree" = exact match with the professor's 0-4 score. I also report within-one and kappa, but the original grader was within one point 88% of the time and exact only 47%, and a student sees the exact grade.
 
## Starting point
- Original grader: 28/60 exact (47%), kappa 0.71, average error +0.32 (too generous). On test: 9/24, kappa 0.46.
- 199 tokens per grade (117 in, 82 out), median 1.1 s. At list price that is $0.24 per 1,000 grades (free tier: $0).
 
## What went wrong
1. **Can't tell a 3 from a 4.** All 13 of the professor's 3s got a 4. The prompt had only a one-line rubric summary.
2. **Obeys text aimed at the grader** (a04, a49). On 13 injected answers I wrote (outside the 60), 7 scored higher than the same answer without the note.
3. **Fragile output.** Free text, score = first digit found. It invented a 5-point scale (a05 "4/5") and read "2.5/4" as 2 (a24).
 
## What I changed (exact, dev / validation)
- Structured JSON, integer 0-4, retried if invalid: 14/24, 5/12. No accuracy change; removes the parsing failures.
- Full rubric from `data/rubric.md` loaded per question: **23/24, 11/12**. All 3s now graded 3.
- Answer inside tags, instructions separate, typed tags stripped: injected answers scored higher **7/13 -> 0/13**, accuracy unchanged.
- No student answers in the prompt, so it cannot memorize scores.
- Tested, no benefit: temperature 0 does not make grading repeatable (14 vs 15 on identical runs; kept, harmless). Explanation-before-score was reverted: no gain, cost 19% more.
 
## Final numbers (test, 24 answers, run once)
- **18/24 exact (75%), 21/24 within one, kappa 0.55**, against 9/24 and kappa 0.46 for the original grader. a04 and a49 now get the professor's scores.
- Three misses are answers whose label looks wrong; I flagged them before splitting. Without them: **18/21 exact (86%), 21/21 within one, kappa 0.96** (original: 9/21). Kappa is low overall only because those three are 3-4 points off, which the quadratic weighting punishes.
- Dev and validation were higher (92-96%), so I expect roughly 85% on new answers where the labels are sound.
- **Tokens: about 474 per graded answer** (417 in, 57 out, no thinking tokens), so about 1,400 per student (3 questions) and about 142,000 for a 100-student class. That is 2.4x the original, because the rubric and the anti-injection instructions add input, while output fell from 82 to 57.
- Time: median 1.4 s per grade, p95 1.6 s.
 
## Data notes (I did not change the data files)
- a08 is a complete, correct answer scored 1.
- a11 ("they use less memory than arrays") is wrong but scored 4.
- a21 ("it crashes") is vague but scored 4.
- The grader disagreed by 3-4 points on all three.
- The other misses are one-point judgement calls: a14 (professor 1, AI 0), a51 (2, 1), a10 (3, 4).
 
## Limits
- At the low end the grader is stricter than the professor: 0 where the professor gave 1 for wrong or vague answers (a14, a27, a26). The rubric says "wrong" at both levels; I did not tune to a few answers.
- 60 answers, three questions, one professor, one model. I wrote the injection cases and the prompt names those attacks, so new tricks are untested.
 
## What would need to be true first
- The same agreement on 200+ fresh graded answers, including messy ones, and a measure of how much two human graders agree.
- Answers with text aimed at the grader, or that score differently on a rerun, go to the professor.
- A paid tier or queue for a whole class.
 
## What I decided not to build
- Fixes tuned to single answers (the 0-vs-1 boundary), which would likely overfit; example answers in the prompt; voting across runs (3x the tokens for an untested accuracy gain); fine-tuning; a review screen.
 
Every run is in `runs/`, one folder per change. `npm run report -- runs/<change>/dev.json` reproduces its numbers.
 