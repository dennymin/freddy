# Freddy

A small ASCII cat who lives at the bottom right of Claude Code, under the input. Click him to pet him.

He looks best in the fullscreen layout: run `/tui fullscreen` once. Without it, or in a narrow window, you see just his face.

## Install

In a Claude Code terminal session:

```
/plugin install freddy --marketplace dennymin/freddy
```

This repository is private, so the computer needs access to it first: `gh auth login`, then `gh auth setup-git`.

## Update

In a terminal, then restart Claude Code:

```
claude plugin marketplace update freddy
claude plugin update freddy@freddy
```

## Commands

`/freddy` with `pet`, `sleep`, `yarn`, `groom`, `watch`, `stretch`, `pounce`, `loaf`, `box`, `walk`, `talk`, `hide` or `show`.

`/freddy chat [message]` opens a chat with him. Each message is a small Haiku call on your plan; everything else he says is canned.
