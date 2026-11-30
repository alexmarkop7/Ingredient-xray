# How to get X-Ray Eats into the App Store (first-timer guide)

You do not need to know how to code. Every step below is a click or a copy-paste. Budget: about **$99/year** (Apple) plus, if you don't own a Mac, roughly **$1/hour or $35/month** for a cloud Mac. Realistic timeline: Apple account approval 1-3 days (longer for a company), then about **half a day** of work, then Apple's review (usually 1-2 days).

What's already done for you in this repository: the iOS project (`ios/`), icon set, splash screen, camera permission text, the native barcode scanner, the offline library, the privacy and support pages, and the store listing text and screenshots (`appstore/`).

What only you can do: pay Apple, sign the app with your Apple account, build it on a Mac, upload it, and press Submit.

> **Honest status:** I built all of this on a Linux machine, which cannot run Xcode. The web app, the offline library, the privacy/support pages and the native-scanner hook-up are tested. The actual iOS build, signing, and a real camera scan on an iPhone have **not** been tested; that first run happens on your Mac (step 6-7). If Xcode shows an error, see "If something goes wrong" at the bottom.

---

## Step 0: Decide three things first

1. **Who is the publisher?** *Individual* (your legal name shows on the App Store; fastest) or *Organization* (a company name shows; you need a legal entity and a free D-U-N-S number; takes days to weeks). Individual is fine to start; you cannot easily convert later.
2. **The bundle ID.** The repo uses the placeholder `com.xrayeats.app`. It's a unique name for your app, written backwards like a web address, e.g. `com.yourname.xrayeats`. **You cannot change it after your first upload**, so decide now. If `com.xrayeats.app` is already taken by someone else, Xcode will tell you; pick another.
3. **A real support email** for the privacy and support pages (do **not** use one you don't want public). See step 10.

## Step 1: Enroll in the Apple Developer Program

1. Make (or choose) an **Apple ID** with two-factor authentication on.
2. Go to <https://developer.apple.com/programs/enroll/> and sign in. Easiest path: enroll **in the Apple Developer app on an iPhone or Mac** (App Store > "Apple Developer").
3. Choose Individual (or Organization), accept the agreement, pay the **$99/year** fee.
4. Wait for the "Welcome to the Apple Developer Program" email (minutes to ~2 days). You can't upload apps until this arrives.
5. Also accept any new agreements: <https://appstoreconnect.apple.com> > Business/Agreements. For a **free** app you do not need banking or tax forms.

## Step 2: Get a Mac (skip if you have one)

You need a Mac with **Xcode 26 or newer** (Apple requires builds made with Xcode 26 / the iOS 26 SDK). Free from the Mac App Store, about 15 GB.

No Mac? Rent one by the hour:
1. Go to <https://www.macincloud.com>. Pick **Pay-As-You-Go** (about $1/hour, ~$4/day; a 24-hour $0.99 trial exists on monthly "Managed" plans) and choose an **M-series Mac with macOS Tahoe 26** (Xcode 26 is pre-installed on the plans that list it; confirm Xcode version before paying).
2. They email you a remote-desktop login. Use the **Microsoft Remote Desktop** app (Windows/Mac/iPhone) to connect. It looks like a normal Mac in a window.
3. Everything below happens inside that remote Mac. When you're done, you can stop paying.

Heads-up for cloud Macs: you **cannot plug your iPhone into a cloud Mac**, and the Xcode simulator has **no camera**. So you'll test the scanner on your own iPhone via **TestFlight** (step 9) instead of by cable. That's fine and normal.

## Step 3: Install the tools (once, on the Mac, in Terminal)

Open **Terminal** (Spotlight: press Cmd+Space, type Terminal). Paste each line, press Return, and wait for it to finish:

```bash
# Is Node.js 22 or newer installed?
node -v
```
If that says "command not found" or a number below 22, install Node from <https://nodejs.org> (the "LTS" macOS installer), then close and reopen Terminal.

```bash
# CocoaPods (iOS dependency manager; the barcode scanner needs it)
pod --version
```
If "command not found": run `brew install cocoapods` (if `brew` is also missing, install Homebrew from <https://brew.sh> first), or `sudo gem install cocoapods`. On a managed MacinCloud plan without admin rights use `gem install cocoapods --user-install` and follow its on-screen PATH note.

```bash
# Git (usually already there; macOS offers to install it the first time)
git --version
```

## Step 4: Download the project

The whole project lives in the GitHub repository **alexmarkop7/Ingredient-xray**:

```bash
cd ~/Desktop
git clone https://github.com/alexmarkop7/Ingredient-xray.git
cd Ingredient-xray
```
(No Git? On the repo page, click the green **Code** button > **Download ZIP**, unzip it, then in Terminal `cd` into the unzipped folder.)

## Step 5: Install and sync

Still in the project folder:

```bash
npm install          # downloads Capacitor + the barcode plugin, and builds the www/ web bundle
npx cap sync ios     # copies the web app into the iOS project and runs `pod install`
```
Expected: lines ending in "✔ sync ios" and "Installing pods". If `pod install` complains, run `cd ios/App && pod install --repo-update && cd ../..` and read "If something goes wrong".

> Whenever you (or I) change the web app later, repeat `npm run ios:sync` (it rebuilds www/ then syncs).

**Optional, but do this now if you picked a different bundle ID:** open `capacitor.config.json`, change `"appId"` to your bundle ID, save, and run `npx cap sync ios` again. (You'll also set it in Xcode in step 6.)

## Step 6: Open in Xcode and set up signing

```bash
npx cap open ios
```
This opens **App.xcworkspace** in Xcode. (Always open the `.xcworkspace`, never `.xcodeproj`, because of CocoaPods.)

1. In the left sidebar click the blue **App** project icon at the top > under **TARGETS** choose **App** > the **Signing & Capabilities** tab.
2. Tick **Automatically manage signing**.
3. **Team:** choose your name/company. If the list is empty: Xcode menu > **Settings > Accounts** > **+** > Apple ID > sign in, then pick the team.
4. **Bundle Identifier:** replace `com.xrayeats.app` with your final ID (it must match across Xcode and `capacitor.config.json`). If Xcode says it "is not available", choose another.
5. Click the **General** tab. Check: *Display Name* = **X-Ray Eats**, *Version* = **1.0**, *Build* = **1**, *Minimum Deployments* = **iOS 15.5**, *iPhone* only. (Each time you upload another build later, bump **Build** by 1: 2, 3, ...)
6. The red errors should disappear after a few seconds. A yellow warning or two are normal.

## Step 7: Run it once to check it works

- **Simulator (any Mac):** at the top of Xcode choose an iPhone (e.g. iPhone 16 Pro) and press the ▶ **Run** button. The app should launch showing the yellow splash, then onboarding. Tap an example product on Home: it should open with no internet. The scan button will say the camera isn't available (simulators have no camera). That's expected.
- **Your own iPhone (only if your Mac is physically yours):** plug it in with a cable, unlock it, tap "Trust", enable **Settings > Privacy & Security > Developer Mode** (the phone restarts), choose your iPhone at the top of Xcode, press ▶. First launch may need **Settings > General > VPN & Device Management > trust your developer certificate**. Scan a real barcode; the native full-screen scanner should open.

## Step 8: Create the app record in App Store Connect

1. Go to <https://appstoreconnect.apple.com> > **Apps** > **+** > **New App**.
2. Platform **iOS**. Name **X-Ray Eats** (if taken, add a word, e.g. "X-Ray Eats: Food Scanner"). Primary language English (U.S.). **Bundle ID:** pick the one from step 6 (it appears after Xcode first signs, or register it at developer.apple.com > Certificates, IDs & Profiles > Identifiers). SKU: `xrayeats-ios-1`. Access: Full Access.
3. You'll fill in the rest in step 11 using `appstore/LISTING.md`.

## Step 9: Archive, upload, and test with TestFlight

1. In Xcode, at the top choose the destination **Any iOS Device (arm64)** (not a simulator).
2. Menu **Product > Archive**. Wait a few minutes. The **Organizer** window opens.
3. Select the archive > **Distribute App** > **App Store Connect** > **Distribute** (keep the defaults: upload, "Automatically manage signing", include symbols) > wait for "Upload Successful".
4. In App Store Connect > your app > **TestFlight**. After 5-30 minutes the build shows "Processing", then ready. (If it asks about **Export Compliance**, answer **No encryption beyond standard HTTPS**; Info.plist already declares this so it normally doesn't ask.)
5. Under **Internal Testing** click **+** to create a group, add yourself (your Apple ID must be added under Users and Access first), and add the build.
6. On your iPhone install the free **TestFlight** app, sign in with the same Apple ID, install **X-Ray Eats**, and test:
   - first launch shows onboarding with the "informational only" notice;
   - the Scan button opens the **native** full-screen scanner and reads a real product barcode (try something from your pantry);
   - turn on **Airplane Mode** and open an example from Home: it must still work;
   - About screen shows the Open Food Facts credit; Privacy and Support links open;
   - Share works.
   If anything is wrong, tell me what you saw (a screenshot helps) and I'll fix it; then bump Build and re-upload.

## Step 10: Fix the two placeholders before you submit

1. **Support email and publisher name.** In the repo, `privacy.html` and `support.html` contain **yellow highlighted placeholders** (`support@REPLACE-WITH-CONFIRMED-ADDRESS.example` and `[PUBLISHER NAME: confirm]`). Replace them with real values and delete the yellow "Draft for the owner" boxes. Easiest: on GitHub open the file > pencil icon > edit > Commit. GitHub Pages republishes in about a minute: check <https://alexmarkop7.github.io/Ingredient-xray/privacy.html>. (Or ask me and give me the address.)
2. **Bundle ID / copyright.** Use your final bundle ID everywhere and put your legal name or company in the Copyright field.

## Step 11: Fill in the App Store page

In App Store Connect > your app > **iOS App > 1.0 Prepare for Submission**, use `appstore/LISTING.md` (copy-paste):

- **Screenshots:** from `appstore/screenshots/`. Upload the **6.7-inch (1290x2796)** set to the iPhone 6.9"/6.7" slot and the **6.5-inch (1284x2778)** set to the 6.5" slot if it asks. Min 1, max 10; I made 10 per size (the last four show the ingredient glossary, history, dark mode and Find it at).
- **Promotional text, Description, Keywords, Support URL, Marketing URL, Version, Copyright.**
- **Build:** click **+** next to Build and pick the build you tested in TestFlight.
- **App Review Information:** sign-in **not required** (leave unchecked), add your phone/email, and paste the **Notes** text from LISTING.md.
- **Left sidebar > App Information:** Category (Primary *Food & Drink*, Secondary *Lifestyle*), **Content Rights** (yes: third-party data with attribution), **Age Rating** > Set Up Age Ratings (answers in LISTING.md; expect **9+**).
- **Left sidebar > App Privacy:** Privacy Policy URL, then **Get Started** and answer per LISTING.md ("Search History, not linked to you, not used for tracking, App Functionality").
- **Pricing and Availability:** Free, all countries (or choose).
- **Export compliance / encryption:** already declared in the app.

## Step 12: Submit

1. Top-right **Add for Review** > **Submit to App Review**. Release option: *Manually release* is a good choice for a first app (you press the button after approval).
2. You get emails as the status changes: Waiting for Review > In Review > **Ready for Distribution** (approved) or **Rejected** (with reasons; you can reply in the Resolution Center).
3. If you chose manual release, click **Release This Version**. The app is live within about a day.

---

## The one real risk: Guideline 4.2 "Minimum Functionality"

Apple rejects apps that are "just a website in a wrapper" (Guideline 4.2). X-Ray Eats started as a web app, so this is the likeliest reason for a rejection. What's in place to reduce that risk:

- **Not a wrapper around a live site.** All web files are packaged inside the app (`capacitor.config.json` has no `server.url`), and it launches and works with no internet.
- **A native barcode scanner** (Google ML Kit, full-screen native camera UI), used instead of the web camera. Real-time scanning is the core of the app, so the core feature is native.
- **Works offline**: 80+ products with scores, X-ray posters, swaps and photos are bundled.
- **On-device photo reading** (barcode from a chosen photo, and OCR of an ingredient label), native camera/photo permissions, the native iOS share sheet, an About screen with licenses, a first-launch onboarding, and personalization saved on device.
- The **App Review notes** in `LISTING.md` tell the reviewer exactly how to see all of this without a barcode.

If Apple still rejects under 4.2: don't panic and don't resubmit blindly. Reply in the Resolution Center explaining the above (offline library, native scanner, on-device OCR), and tell me. Extra native features I can add if needed: real haptics (Capacitor Haptics plugin), home-screen quick actions ("Scan"), a Spotlight/Siri shortcut, a home-screen widget, or a saved-history tab. Each strengthens the case.

## Other review risks worth knowing

- **Health claims (1.4.1).** The app is clearly labeled "informational only, not medical advice" in onboarding, results, and About, and the listing avoids claims of treating or preventing anything. Keep it that way if you edit text.
- **Brand names and images (5.2).** Product photos come from Open Food Facts (CC BY-SA) and brand names are used descriptively with a "not affiliated" notice in About. Don't put brand names in the title, subtitle or keywords.
- **References to named people/protocols.** The in-app "How we score" screen cites sources and says the scores are "inspired by longevity research, not endorsed by Bryan Johnson or anyone cited". If a reviewer objects to naming him, remove that name from `index.html` (search "Bryan") and re-sync.
- **Data attribution.** The Open Food Facts ODbL credit is in About and the footer of the privacy page. Keep it.

## If something goes wrong

| Symptom | Fix |
|---|---|
| `npx: command not found` / `node` too old | Install Node 22+ from nodejs.org, reopen Terminal. |
| `pod: command not found` | Step 3 CocoaPods install. |
| `pod install` fails with "platform" / "deployment target" | In `ios/App/Podfile` the line must read `platform :ios, '15.5'` (it does). Run `cd ios/App && pod repo update && pod install`. |
| Xcode: "Signing requires a development team" | Step 6.3, add your Apple ID under Settings > Accounts. |
| Xcode: "Bundle identifier is not available" | Pick a different ID (step 6.4) and update `capacitor.config.json`, then `npx cap sync ios`. |
| Build fails in the **Pods** project about Swift/Xcode version | Update Xcode to 26+ (Mac App Store), then Product > Clean Build Folder and rebuild. |
| App shows a blank white screen | Run `npm run ios:sync` (the www/ folder wasn't built) and rebuild. |
| Scan button does nothing on a real phone | iPhone Settings > X-Ray Eats > Camera must be on. If still nothing, tell me the exact message shown. |
| "Missing compliance" on a TestFlight build | Choose "None of the algorithms mentioned above" (standard HTTPS only). |
| Upload says "Invalid icon" or "alpha channel" | Icons in `ios/App/App/Assets.xcassets/AppIcon.appiconset` are RGB without transparency; if you replaced any, flatten them. |

## Quick reference: commands you'll reuse

```bash
git pull                     # get my latest changes
npm install                  # only if package.json changed
npm run ios:sync             # rebuild web bundle + sync into iOS
npx cap open ios             # open Xcode
```
Then in Xcode: bump **Build**, **Product > Archive > Distribute App**.
