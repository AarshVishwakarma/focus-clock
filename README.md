# Focus Clock

Turn a spare screen into a quiet study clock. Run a stopwatch, count down to a deadline or alternate focus sessions with breaks. Customize the dial, mix background noise and track your streaks. The clock works offline after setup, with no Focus Clock account.

**[Download for Windows x64 (.exe)](https://github.com/AarshVishwakarma/focus-clock/releases/latest/download/FocusClock-Windows-x64.exe)** · [Browser version (.zip)](https://github.com/AarshVishwakarma/focus-clock/archive/refs/heads/main.zip) · [Releases and checksums](https://github.com/AarshVishwakarma/focus-clock/releases/latest)

## Get started on Windows

1. On a 64-bit Intel or AMD Windows PC, use the Windows download above. On the Releases page, expand **Assets** and choose **FocusClock-Windows-x64.exe**. The source archives are for browser use or development.
2. Move the downloaded launcher to a folder you want to keep, then double-click it. On first launch it unpacks the app under `%LOCALAPPDATA%\Programs\Focus Clock` and opens the clock. You don't need Git, Node.js or a developer SDK to run it.
3. Use the same launcher next time. For quick access, right-click it and choose **Show more options → Send to → Desktop (create shortcut)** if available.

The launcher is **unsigned**, so Windows may display an unknown-publisher warning. Check that the download came from this repository. To verify the file, open PowerShell in the download folder and run the following command. Compare the result with **SHA256SUMS.txt** from the same release. If it differs, discard the file.

```powershell
Get-FileHash .\FocusClock-Windows-x64.exe -Algorithm SHA256
```

If startup reports a missing WebView2 runtime, install Microsoft's [Evergreen WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) and reopen the launcher. If your device blocks unsigned apps, use the browser option below.

## Use a browser on macOS, Linux or Windows

1. Download the [project ZIP](https://github.com/AarshVishwakarma/focus-clock/archive/refs/heads/main.zip), or choose **Code → Download ZIP** on GitHub.
2. Extract the entire archive. Open the **focus-clock-main** folder and double-click **index.html**. Keep the scripts, stylesheets and fonts alongside it.
3. Bookmark the page. Use the same browser profile and file location each time. Some browsers restrict storage for local files.

## Try a first session

For a 25-minute study block, press **T**, set a 25-minute countdown and start it. For repeated work and rest periods, choose **Start Focus → Pomodoro** instead. Leave the app open and your device awake for the end chime.

| What you want to do | Where to find it |
| --- | --- |
| Work without a time limit | **Start Focus → Now** starts a stopwatch. |
| Set a quick timer | Click the red dot or drag around the dial. The 3, 6 and 9 marks correspond to 15, 30 and 45 minutes. |
| Change the look | Switch between **Analog** and **Digital**, then open **Customize** for colors and typography. |
| Play background audio | Click the music note for noise or tones. Start at low volume. Open **S → Mix** to blend three noise layers. |
| Plan the day or check progress | Press **Y** for Today or **P** for Progress. |
| Find a feature | Move the pointer to reveal the controls. Click **Guide** beside the music note or press **?** to search. Press **Esc** to close it. |

## Updates and privacy

- **Windows:** Close the clock and download the latest launcher. Replace your old launcher in the same location to keep your shortcut working. The Windows build keeps its data separately in `%LOCALAPPDATA%\FocusClockCommunity\Profile`.
- **Browser:** Keep your folder path and browser profile consistent. Private browsing, clearing site data or moving files can make history unavailable.
- **Switching devices:** Progress stays on the device. The desktop and browser versions do not sync. For a readable copy of your sessions, open **Guide**, search for **Records** and choose **Full history JSON** in Records. This export is a session log, not a full settings backup. Check for private notes before sharing it.

## About the project

This independent project takes design inspiration from [Focus Clock](https://focusclock.app/). The public edition uses Web Audio for white, pink and brown noise, tones and three-layer mixes. It omits third-party ambient recordings whose redistribution terms were unverified. The bundled fonts include their [individual licenses](fonts/).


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

1. Get [Microsoft.Web.WebView2 1.0.4443.33 from NuGet](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4443.33). Extract the package as a ZIP into `windows/sdk/` so that `lib/`, `runtimes/`, `LICENSE.txt` and `NOTICE.txt` are directly inside that folder.
2. Run `./windows/build.ps1` from the project root in PowerShell. If rebuilding, move any previous `windows/release/` folder aside first.
3. Open the generated **Focus Clock.exe**. The unsigned launcher extracts the app into the current user's local Programs folder and starts it.

The SDK and generated binaries are excluded from source control. No project-wide open-source license has been selected.
