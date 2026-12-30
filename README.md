# Focus Clock

An offline study clock with a stopwatch, countdowns, Pomodoro sessions, daily goals, streaks and a customizable analog or digital face. This independent project takes design inspiration from Focus Clock (focusclock.app).

## Try it

Download and extract the source ZIP, then open **index.html** in a modern browser. Keep the folder together. No account or server is required. Browser storage for local files can vary, so keep the same file location and browser profile for continuity.

- Click the red dot or press **T** for a countdown.
- Press **S** for Focus Studio or **Y** for today's plan.
- Open **Guide** beside the music button or press **?** for shortcuts and feature search.
- Keep the device awake and the app open for timer sounds. Start at low volume.

The sharing edition uses Web Audio for white, pink and brown noise, tones and three-layer mixes. It omits the original nature and place recordings because their redistribution terms were unverified. The included fonts have individual licenses in [fonts](fonts/).

## Privacy

Session history, notes, tasks and preferences stay in local browser storage or the desktop app's WebView2 profile. Clearing that storage can erase progress. Review backups, calendar files, screenshots and exports before sharing them. The Windows sharing edition uses a separate FocusClockCommunity profile.

## Project layout

- **index.html** and **mini.html** provide the main and mini clock views.
- **app.js**, **dial.js**, **audio.js** and **colors.js** handle sessions, drawing, sound and customization.
- **studio.js** and **tools.js** include the planner, progress tools and searchable guide. The three CSS files style the interface.
- [Feature guide](Focus-Clock-Guide.md) and [additional tools](Focus-Clock-100.md) describe the clock's features. The in-app guide also covers newer additions.
- **windows/** holds the C# WebView2 app, launcher, manifest and PowerShell build script.

## Run the checks

With Node.js 20 or later, run these commands from the project root.

```sh
node tests/testJourney.cjs
node tests/test-additions.cjs
```

## Optional Windows x64 build

Use Windows with PowerShell 7, Node.js, the .NET Framework 4.x x64 C# compiler and the Microsoft Edge WebView2 Runtime.

1. Get Microsoft.Web.WebView2 version 1.0.4443.33 from NuGet. Extract the package as a ZIP into `windows/sdk/` so that `lib/`, `runtimes/`, `LICENSE.txt` and `NOTICE.txt` are directly inside that folder.
2. Run `./windows/build.ps1` from the project root in PowerShell. If rebuilding, move any previous `windows/release/` folder aside first.
3. Open the generated **Focus Clock.exe**. The unsigned launcher extracts the app into the current user's local Programs folder and starts it.

The SDK and generated binaries are excluded from source control. No project-wide open-source license has been selected.
