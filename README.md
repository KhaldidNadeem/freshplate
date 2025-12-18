# 🥗 FreshPlate - AI-Powered Healthy Meal Recommendations

A full-stack web application that uses **Google Gemini AI** and **Firebase** to provide personalized healthy meal recommendations based on user preferences.

![FreshPlate](https://img.shields.io/badge/Powered%20by-Google%20Gemini-blue?style=flat-square)
![Firebase](https://img.shields.io/badge/Backend-Firebase-orange?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

## ✨ Features

- 🤖 **AI-Powered Recommendations** - Google Gemini generates personalized meal suggestions
- 🍽️ **Multiple Diet Types** - Halal, Vegetarian, Vegan, Keto, High-Protein, Low-Carb, Mediterranean
- 📊 **Detailed Nutrition Info** - Calories, protein, carbs, fat for every meal
- 📜 **History & Favorites** - Save and revisit past recommendations
- 🔐 **Secure Authentication** - Firebase Auth with Email/Password and Google Sign-In
- 📱 **Responsive Design** - Works beautifully on desktop and mobile
- 🌐 **External API Integration** - Open Food Facts for additional nutrition data

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (HTML/CSS/JS)                   │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────────────┐   │
│  │  index.html │   │   ai.html   │   │    history.html     │   │
│  │  (Landing)  │   │  (AI Chef)  │   │   (Meal History)    │   │
│  └─────────────┘   └─────────────┘   └─────────────────────┘   │
│                              │                                   │
│                         auth.html (Login/Register)               │
└─────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Firebase Cloud Functions                      │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────────────┐   │
│  │  /api/ai    │   │ /api/history│   │     /api/user       │   │
│  │ (Gemini AI) │   │  (Sessions) │   │  (User Profiles)    │   │
│  └─────────────┘   └─────────────┘   └─────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                               │
              ┌────────────────┼────────────────┐
              ▼                ▼                ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Google Gemini  │  │    Firestore    │  │  Firebase Auth  │
│      API        │  │   (Database)    │  │   (Users)       │
└─────────────────┘  └─────────────────┘  └─────────────────┘
                               │
                               ▼
                     ┌─────────────────┐
                     │ Open Food Facts │
                     │  (Nutrition)    │
                     └─────────────────┘
```

## 📁 Project Structure

```
myproject/
├── public/                    # Frontend files (Firebase Hosting)
│   ├── index.html            # Landing page
│   ├── auth.html             # Authentication page
│   ├── ai.html               # AI meal recommendation page
│   ├── history.html          # User's meal history
│   └── app.js                # Firebase initialization & auth helpers
├── functions/                 # Firebase Cloud Functions (Backend)
│   ├── index.js              # API endpoints (/api/ai, /api/history, /api/user)
│   └── package.json          # Node.js dependencies
├── firebase.json             # Firebase configuration
├── firestore.rules           # Firestore security rules
├── firestore.indexes.json    # Firestore indexes
└── README.md                 # This file
```

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS version recommended)
- [Firebase CLI](https://firebase.google.com/docs/cli) (`npm install -g firebase-tools`)
- A [Firebase project](https://console.firebase.google.com/)
- A [Google AI Studio API Key](https://aistudio.google.com/app/apikey)

### Setup Instructions

1. **Clone/Download the project**
   ```bash
   cd myproject
   ```

2. **Install Firebase CLI** (if not already installed)
   ```bash
   npm install -g firebase-tools
   ```

3. **Login to Firebase**
   ```bash
   firebase login
   ```

4. **Initialize Firebase** (if creating a new project)
   ```bash
   firebase use --add
   # Select your Firebase project
   ```

5. **Install Cloud Functions dependencies**
   ```bash
   cd functions
   npm install
   cd ..
   ```

6. **Set up your Gemini API Key**
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   # Enter your API key from Google AI Studio
   ```

7. **Update Firebase Config** (in `public/app.js`)
   Replace the `firebaseConfig` object with your own from Firebase Console:
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT.firebaseapp.com",
     projectId: "YOUR_PROJECT",
     storageBucket: "YOUR_PROJECT.appspot.com",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```

8. **Enable Firebase Services**
   In Firebase Console, enable:
   - Authentication (Email/Password and Google Sign-In)
   - Cloud Firestore
   - Cloud Functions
   - Hosting

9. **Deploy to Firebase**
   ```bash
   firebase deploy
   ```

### Local Development

To run locally with emulators:
```bash
firebase emulators:start
```

Or serve only hosting:
```bash
firebase serve --only hosting
```

## 🔒 Firestore Security Rules

The project includes security rules that ensure:
- Users can only read/write their own profile data
- Users can only access their own meal sessions
- Unauthenticated users cannot write to the database

```javascript
// Users can only read/write their own data
match /users/{userId} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}

// Sessions belong to their creator
match /sessions/{sessionId} {
  allow read: if request.auth != null && resource.data.userId == request.auth.uid;
  allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
  allow update, delete: if request.auth != null && resource.data.userId == request.auth.uid;
}
```

## 🤖 AI Prompt Design

The Gemini API is configured with a structured prompt that ensures consistent JSON output:

**System Prompt:**
```
You are FreshPlate AI, a professional nutritionist and chef assistant.
When given meal preferences, respond with ONLY valid JSON containing:
- mealName, description, cookTime, difficulty
- calories, protein, carbs, fat
- ingredients array, instructions array
- tips (chef's tip), dietaryInfo array
```

**Example Input:**
```json
{
  "time": "Under 30 minutes",
  "diet": "Halal",
  "include": "chicken, rice",
  "avoid": "nuts"
}
```

**Example Output:**
```json
{
  "mealName": "Halal Chicken Biryani",
  "description": "Aromatic rice dish with tender chicken...",
  "cookTime": "25 minutes",
  "difficulty": "Medium",
  "calories": 450,
  "protein": "32g",
  "carbs": "48g",
  "fat": "14g",
  "ingredients": ["500g chicken thighs", "2 cups basmati rice", ...],
  "instructions": ["Marinate chicken...", "Cook rice...", ...],
  "tips": "Toast spices before adding for extra flavor",
  "dietaryInfo": ["Halal", "High Protein"]
}
```

## 📊 Firestore Collections

### `users`
```javascript
{
  uid: "string",
  email: "string",
  displayName: "string",
  photoURL: "string | null",
  createdAt: "timestamp",
  preferences: {
    defaultDiet: "string",
    defaultTime: "string"
  }
}
```

### `sessions`
```javascript
{
  userId: "string",
  prompt: "string",
  preferences: {
    time: "string",
    diet: "string",
    include: "string",
    avoid: "string"
  },
  response: {
    mealName: "string",
    description: "string",
    // ... full meal data
  },
  createdAt: "timestamp"
}
```

## 🛠️ API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/ai` | POST | Generate AI meal recommendation |
| `/api/history` | GET | Fetch user's meal history |
| `/api/user` | POST | Create/update user profile |

All endpoints require Firebase Authentication (Bearer token).

## 🎮 Demo Mode

The app includes a demo mode that works without an API key:
- Click "Try Demo Mode" on the AI page
- Generates random meals from a pre-defined list
- Perfect for testing the UI without setup

## 🌐 External API

The app integrates with **Open Food Facts API** to provide additional nutrition data:
- Free, no API key required
- Returns per-100g nutritional values
- Enhances AI-generated nutrition estimates

## 📱 Pages

1. **Landing Page** (`index.html`) - Marketing/intro page
2. **Auth Page** (`auth.html`) - Login/Register with email or Google
3. **AI Chef Page** (`ai.html`) - Main meal recommendation interface
4. **History Page** (`history.html`) - View past recommendations

## 🔧 Environment Variables

For Cloud Functions:
- `GEMINI_API_KEY` - Your Google AI Studio API key (set via Firebase secrets)

## 📝 License

MIT License - feel free to use this project for learning and personal use.

## 🙏 Credits

- [Google Gemini AI](https://ai.google.dev/) - AI meal generation
- [Firebase](https://firebase.google.com/) - Backend infrastructure
- [Open Food Facts](https://world.openfoodfacts.org/) - Nutrition data
- Fonts: [Playfair Display](https://fonts.google.com/specimen/Playfair+Display), [DM Sans](https://fonts.google.com/specimen/DM+Sans)

---

Built with ❤️ using AI-powered tools (Google AI Studio, Firebase Studio, Cursor AI)

