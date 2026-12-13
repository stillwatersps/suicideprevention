# Gentler options first after a very low check-in, December 13, 2026

Owner: Claude, at one founder's request. Branch: `app/growth`, pushed to `app/circle-log` (pull request 36). Not on
`main`; publishes nothing. **A draft: the other founder and the licensed reviewer haven't agreed.**

## Why

The founder: prompting the person to call 988 immediately can come as a shock and feel overbearing; move it below the
other options during a check-in.

## What changed

The app's support screen after a very low check-in (`#tl-flow-support` in `app/src/text/redesign.en.html`, Spanish from
`redesign.es.json`):

| Before | Now |
| --- | --- |
| "You don't have to do this alone. You can talk to someone right now." | "Here are some things that might help right now. Choose any that feel right." |
| Call 988, Text 988, Call 911 first | One line: "988 and 911 are at the top of the screen whenever you need them." |
| Then the person's own tools, then other cards | The person's safety plan, letter or message (if they have them), Grounding, Ten minutes at a time, Other ways to reach someone, Tell someone I trust |
| | Then "If you'd like to talk to someone": the 988 line, Call 988, Text 988, Call 911, What happens when you contact 988, Care near me |

The crisis bar at the top of every screen is unchanged, so Call 988, Text 988 and Call 911 stay on screen and one tap
away the whole time. The replaced sentence is kept unused in the word lock.

Not changed, and open for the founder: the screen after a meditation ("How do you feel now?", very low) and the Daily
check-in's result still put 988 first.

## Checked

- Eight tests required Call 988 to be the first button on this screen: `expect`, `ways`, `ground`, `letter`, `nearby`,
  `plan`, `reach` and `ride`. That was the rule being changed. Each now requires the new order, the panel's own Call
  988, Text 988 and Call 911, and the bar's 988 and 911 links on screen. All pass.
- The full app suite: 5,585 passed and 10 failed on the first run, all of them that old order rule. All pass after the
  update, so 5,595 passed and 0 failed. Safety (174), redesign (940), unit tests (353), lint, the site check and the word
  lock pass too.

## For the reviewer

Does gentler-first fit safe-messaging guidance after a very low check-in, or should 988 lead?
