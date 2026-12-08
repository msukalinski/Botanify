# Botanify

A mobile app for keeping houseplant care organized.

**[Android APK — open the Expo build page](https://expo.dev/accounts/msukalinskis-team/projects/botanify/builds/a0d15a1d-a64d-4dae-a9e5-de1ffb93c5fc)**

**[Download Android APK Link from GitHub Releases](https://github.com/msukalinski/Botanify/releases/tag/v1.0.0)**

**[Download Android APK File from GitHub Releases](https://github.com/msukalinski/Botanify/releases/download/v1.0.0/Botainy.v1.0.0.apk)**

Open the build page to download or install the Android APK. This standalone app runs without Expo Go or a development server. An internet connection is needed for account access, plant data, and photo uploads.

Demo user:
- email: pesho@abv.bg, password: asdasd;

## Functional Guide

### Project Overview

**Application Name:** Botanify

**Application Category / Topic:** Plant care and personal organization.

Main Purpose:

Botanify helps people organize their houseplants and remember when to water them. Users can save plant details and photos, set a watering routine, and see which plants need care. Phone reminders help them follow that routine without having to check each plant manually.

### User Access & Permissions

#### Guest (Not Authenticated)

Guests can open the Login and Register screens. They can sign in with an email and password or create an account with a username, email, password, and password confirmation. The plant collection and other main screens are available after signing in.

#### Authenticated User

- Main tabs: Home, Plants, Add Plant, Reminders, and Profile.
- Plant Details: view a plant’s photo, information, watering status, notes, and reminder preference.
- Create, edit, and delete plants in their own collection. They can also mark plants as watered and change their phone reminders.
- Profile: view their account details and statistics, then log out when needed.

### Authentication & Session Handling

#### Authentication Flow

1. When the app starts, it shows a loading indicator while Supabase checks for a saved session.
2. UserProvider receives the authentication state and makes the current user available to the screens. Users without a session see Login and Register; signed-in users see the main app.
3. After successful login or registration, the authentication state changes and the main tabs appear automatically. Registration also saves the chosen username in the user’s account metadata.
4. Logging out signs the user out on the current device and returns them to the authentication screens. Their saved plants remain in the database, and the app clears its local plant reminders.

#### Session Persistence

Supabase manages the authentication session. On Android and iOS, the session is saved using AsyncStorage. React Context shares the current session and user with the application.

When the app restarts, Supabase restores the saved session and refreshes it when possible. The user can continue without entering their credentials again while the session remains valid.

### Navigation Structure

#### Root Navigation Logic

RootNavigator checks the user from the authentication context. It displays either the Login/Register screens or the authenticated stack. The internal plant screens are not registered in the logged-out navigation flow.

#### Main Navigation

- Home: recently added plants, a summary of watering care, and simple plant-care tips.
- Plants: the full collection, name search, All/Needs water filters, and pull-to-refresh.
- Add Plant: the form for creating a plant and optionally adding a photo.
- Reminders: watering schedules grouped as Overdue, Today, Upcoming, or Start tracking. Plants can be marked watered here.
- Profile: username, email, membership date, counts of plants, enabled reminders, and plants due today, plus logout.

#### Nested Navigation

The root Stack Navigator contains the main Bottom Tab Navigator. Plant Details and Edit Plant are additional screens in that stack, so users can open them from a tab and return with Back.

There are nine screens in total: Login, Register, Home, Plants, Add Plant, Reminders, Profile, Plant Details, and Edit Plant.

### List → Details Flow

#### List / Overview Screen

The Plants screen displays the signed-in user’s collection in a two-column grid. Cards show the photo or a placeholder, plant name, location, watering status, and last-watered information. Home also shows up to six recently added plants.

Users can search by plant name, filter plants that need water, pull down to reload data, and tap a plant to open its details. They can also open a plant from Home or Reminders.

#### Details Screen

Tapping a plant card opens Plant Details. This screen loads the current record and displays its information, photo, watering routine, light preference, notes, and reminder controls. It also provides Mark watered, Edit, and Delete actions.

Navigation passes the plant’s ID as the plantId route parameter. Details uses this ID to fetch the plant from Supabase. Edit Plant receives the same parameter to load the record being edited.

### Data Source & Backend

#### Backend Type

Real backend: Supabase.

Supabase Auth handles accounts and sessions. The plants table stores the collection, and Supabase Storage stores uploaded photos in the plant-images bucket. Each plant belongs to a user through its ownerId. The backend is configured to restrict access to each user’s own plant records.

### Data Operations (CRUD)

Plant data is fetched and changed through service functions that use the Supabase SDK.

#### Read (GET)

The app fetches the user’s plants for Home, Plants, Reminders, and Profile statistics. Details and Edit fetch one record by plantId. Pull-to-refresh on Home, Plants, and Reminders requests fresh data from the server.

#### Create (POST)

The user completes Add Plant with a name, optional species/location/notes, watering frequency, last watering date, light preference, and reminder choice. They may take or select a photo and preview it. On submission, the photo is uploaded if present, the plant is saved with the current user as its owner, and the app opens Plants.

#### Update / Delete (Mutation)

- Update: Edit Plant loads the existing values. The user can change the details and keep, replace, or remove the photo. Mark watered saves today’s watering date and recalculates the next watering day. Early watering asks for confirmation, and a plant already watered today cannot be marked again.
- Delete: Plant Details asks for confirmation before removing the plant. Its scheduled phone reminder is cancelled as part of the deletion flow.

After a successful change, the affected screen updates its state or returns to a screen that reloads on focus. Watering updates refresh the visible status, and reminder scheduling is updated after relevant changes. Manual refresh keeps the current content visible and preserves the Plants search and filter.

### Forms & Validation

#### Forms Used

- Login: email and password.
- Register: username, email, password, and password confirmation.
- Add Plant: plant information, care preferences, optional photo, and notes.
- Edit Plant: the same plant fields, prefilled with the existing values.
- Input controls: text fields, a reminder Switch, custom choice chips for last watering and light preference, and a plus/minus watering-frequency stepper.
- Keyboard and layout: keyboard-aware scrolling and KeyboardAvoidingView help keep the active input visible. Safe areas and the status bar are configured for mobile screens.

#### Validation Rules

- Username: required; spaces around the value are removed.
- Email: required and must match an email format.
- Password: required and at least six characters long when registering. This field has multiple validation rules.
- Password confirmation: required and must match the password.
- Plant name: required after trimming spaces. An empty name focuses the name input and shows a message.
- Watering frequency: the stepper keeps the value between 1 and 30 days.
- Photo: optional; the upload service accepts JPEG, PNG, or WebP files up to 5 MB.

### Native Device Features

#### Used Native Feature(s)

- Camera and Image Picker: take a plant photo or choose one from the gallery.
- Local notifications: schedule a watering reminder on the user’s phone.

#### Usage Description

Photo selection is used in Add Plant and Edit Plant. The selected image is previewed before saving, uploaded to Supabase Storage on submission, and displayed in the collection, Details, and Reminders. The database field imagePath stores the photo’s public URL.

The phone-reminder switch requests notification permission when needed. Enabled reminders with a known watering date are scheduled for the next eligible 09:00 in the phone’s local time. Each plant has one pending notification; saving relevant changes or marking it watered reschedules it. A denied permission shows an explanation and a link to phone settings.

### Typical User Flow

1. Register an account or log in.
2. Open Add Plant, enter a plant name and care details, and optionally take or choose a photo.
3. Choose how often to water it and when it was last watered. Enable phone reminders if wanted, then save.
4. Find the saved plant in Plants or Home and open its details.
5. Check Reminders to see what is overdue, due today, or coming up.
6. Mark a plant watered after caring for it. The status and next watering date update.
7. Edit the plant when its details or routine change, or delete it after confirmation.
8. View account statistics in Profile. Returning to the app keeps the user signed in while the session is valid.

### Error & Edge Case Handling

- Authentication errors: invalid fields show validation messages, and unsuccessful login or registration shows the backend error in the form.
- Network and data errors: screens show a loading indicator during the initial request and an error with a Retry action if loading fails. A failed manual refresh keeps the last loaded data visible and shows an error.
- Empty collection or search: helpful empty states explain what happened and provide an Add Plant or clear-filters action.
- Missing plant or photo: an unavailable plant shows the missing-record screen; a plant with no photo shows a leaf placeholder.
- Unknown watering date: the plant shows an unknown status and appears in Start tracking. A phone reminder is not scheduled until a watering date is available.
- Saving and permissions: pending states reduce repeated submissions, failed mutations show an error, and denied camera or notification access is explained. A reminder-scheduling problem shows a warning without treating an already saved plant as a failed save.

## Technology Stack

| Area | Technology |
| --- | --- |
| Mobile app | React Native with Expo SDK 58 |
| Navigation | React Navigation Stack and Bottom Tabs |
| Accounts and database | Supabase Auth and PostgreSQL |
| Plant photos | Expo Image Picker, Expo File System, Supabase Storage |
| Phone reminders | Expo Notifications |
| Session state | React Context and AsyncStorage on mobile |
| Layout | React Native StyleSheet, Safe Area Context, Ionicons |
| Android build | EAS Build with the preview APK profile |

## Installation and Running the Project

### Requirements

- Node.js 24.x, version 24.3 or later, and npm.
- The project source code and access to a configured Supabase project.
- For a local Android build: Android Studio/Android SDK and an emulator or a phone with USB debugging enabled.
- For a local iOS build: macOS, Xcode, and the required Apple development setup.

### 1. Install packages

Clone or download this repository, open a terminal in the project root, and run:

```bash
npm install
```

### 2. Configure Supabase

Create a `.env` file in the project root:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Replace the example values with the URL and publishable key from your Supabase project. Restart the development server after changing them.

The app expects the backend to be configured before it runs:

- Email/password authentication in Supabase Auth. The registration flow is intended for a project with email confirmation disabled so a new account can sign in immediately.
- A `plants` table with the fields used by the app: `id`, `ownerId`, `name`, `species`, `location`, `wateringFrequencyDays`, `lastWateredAt`, `lightPreference`, `remindersEnabled`, `notes`, `imagePath`, and `createdAt`.
- Calendar watering dates stored as `YYYY-MM-DD`; an unknown last watering date is `null`.
- Row Level Security policies allowing users to read, create, update, and delete only their own plants.
- A public Storage bucket named `plant-images`, with authenticated upload/select/delete policies restricted to each user's folder. Public image URLs can be viewed by anyone who has the link.

The Profile screen reads its account details from Supabase Auth metadata. It does not need a separate profile-editing service.

### 3. Start the app

Build and run the Android development app:

```bash
npm run android
```

If the development build is already installed on the phone, start Metro with:

```bash
npx expo start --dev-client
```

Other available commands:

```bash
npm run ios
npm run web
```

Use the Android/iOS app to test native camera permissions and scheduled phone notifications. The web version can display and manage plant data, but phone notifications are available only on mobile.

## Building an Android APK with EAS

The `preview` profile in `eas.json` produces an installable APK. Before building, add both Supabase variables to the **preview** environment in the Expo project's environment-variable settings. An ignored local `.env` file is not automatically included in the cloud build.

Then run:

```bash
npx expo-doctor
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

When the build finishes, download and install its APK. Changes to the app icon or native permission configuration require another native build. Configuration values used in the bundled app must also be present when that build is created.

## Quick Test Guide

1. Install the APK from the link at the top and open Botanify.
2. Register a new account or log in. Close and reopen the app to check that the session is restored.
3. Add a plant with a photo, a watering frequency, and a known last-watered date.
4. Open Plants, search for the plant, use the Needs water filter, and pull down to refresh.
5. Open Details, mark the plant watered, and check its updated status in Reminders.
6. Edit the plant's details and photo, save, and reopen Details to see the changes.
7. Enable phone reminders and allow notification permission. Reminders use the 09:00 schedule described in the guide.
8. Delete the test plant after confirmation, check the collection and statistics, and log out.

## Project Structure

| Folder or file | Purpose |
| --- | --- |
| `src/App.jsx` | App providers, navigation container, safe area, and status bar |
| `src/navigation/` | Auth/main navigation, tabs, and stack screens |
| `src/screens/` | The nine application screens |
| `src/components/` | Reusable cards, fields, toggles, loading/error displays, and other UI |
| `src/contexts/` | Shared authentication session |
| `src/hooks/` | Form state, current date, keyboard-aware scrolling, and user context access |
| `src/services/` | Authentication, plant data, photo storage, and notification operations |
| `src/utils/` | Watering dates, reminder scheduling dates, display mapping, and confirmations |
| `src/lib/supabase.js` | Shared Supabase client |
| `assets/` | App icons and local decorative images |

## Current Behavior and Limits

- Phone reminders are local notifications. They do not use a remote push server. One future notification is scheduled per plant; the app does not automatically repeat an overdue alert every day without another scheduling event.
- Notification time is fixed at 09:00 in the phone's local time. Watering calendar calculations currently use the Europe/Athens timezone.
- The Reminders tab shows plant care schedules even when a plant's phone notifications are switched off.
- Plant data and photo operations require internet. There is no offline plant-data synchronization.
- This submission provides an Android APK. The application currently uses a light theme.