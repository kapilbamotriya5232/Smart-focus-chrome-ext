# 🎯 Smart Focus Companion

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white)
![Version](https://img.shields.io/badge/Version-1.0.0-green?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

**Smart Focus Companion** is a powerful Chrome extension designed to boost your productivity through intentional browsing, intelligent time tracking, and customizable focus modes. Take control of your digital habits with real-time insights, website categorization, and distraction-blocking features that help you stay focused on what matters most.

---

## ✨ Features

- 🚀 **Focus Modes** - Block distracting websites with customizable focus sessions
- ⏱️ **Time Tracking** - Monitor time spent on websites with automatic categorization
- 🎯 **Intentionality Prompts** - Pause and reflect before accessing potentially distracting sites
- 📊 **Analytics Dashboard** - Visualize your browsing patterns with detailed insights
- 📺 **YouTube Tracking** - Special tracking for YouTube viewing habits
- 🏷️ **Smart Categorization** - Organize websites into categories (Work, Education, Entertainment, etc.)
- ⚡ **Keyboard Shortcuts** - Quick access with customizable hotkeys
- 🔔 **Smart Notifications** - Stay informed about your browsing habits

---

## 📦 Installation

### Prerequisites

- Google Chrome browser (version 88 or higher)
- Node.js and npm (for building from source)

### Option 1: Install from Pre-built Folder (Recommended)

The repository includes a pre-built `Smart-Focus-Extension` folder ready for immediate use:

1. **Clone or Download the Repository**
   ```bash
   git clone https://github.com/kapilbamotriya5232/Smart-focus-chrome-ext.git
   ```
   Or download as ZIP and extract it.

2. **Open Chrome Extension Management**
   - Open Google Chrome
   - Navigate to `chrome://extensions/`
   - Or access via Menu → More Tools → Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the Extension**
   - Click "Load unpacked" button
   - Navigate to the cloned/downloaded folder
   - Select the `Smart-Focus-Extension` folder
   - Click "Select Folder"

5. **Verify Installation**
   - The extension icon should appear in your Chrome toolbar
   - You may need to pin it for easy access (click the puzzle piece icon and pin Smart Focus)

### Option 2: Build from Source

If you want to build the extension from source code:

1. **Clone the Repository**
   ```bash
   git clone https://github.com/kapilbamotriya5232/Smart-focus-chrome-ext.git
   cd Smart-focus-chrome-ext
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Build the Extension**
   ```bash
   npm run build
   ```
   This creates a `dist` folder with the compiled extension.

4. **Load in Chrome**
   - Follow steps 2-5 from Option 1, but select the `dist` folder instead

---

## 🎮 How to Use

### Getting Started

1. **Click the Extension Icon** - Access the popup menu from your Chrome toolbar

2. **Set Up Your First Focus Mode**
   - Click on Settings (⚙️)
   - Navigate to Focus Modes
   - Create a new mode with:
     - Custom name (e.g., "Deep Work", "Study Time")
     - List of websites to block
     - Schedule (optional)

3. **Enable Intentionality Prompts**
   - Go to Settings → Intentionality
   - Add websites that should trigger reflection prompts
   - Customize your prompt messages

### Core Features

#### 🎯 Focus Modes
Toggle focus modes directly from the popup to instantly block distracting websites:
- Quick toggle with one click
- Multiple modes for different contexts
- Keyboard shortcut: `Ctrl+Shift+F` (Windows) or `Cmd+Shift+F` (Mac)

#### ⏱️ Time Tracking
Automatic tracking starts as soon as you install:
- View today's browsing time in the popup
- See top 3 most visited sites
- Access detailed analytics in the Dashboard

#### 📊 Dashboard
Click "📊 Dashboard" in the popup to access comprehensive analytics:
- Daily, weekly, and monthly views
- Category-wise time breakdown
- Productivity trends
- YouTube watching patterns
- Export data for external analysis

#### 🏷️ Site Categorization
Organize your browsing:
- Click the category dropdown in the popup for the current site
- Choose from preset categories or create custom ones
- Categories include: Work, Education, Entertainment, Social Media, News, Shopping, etc.

#### ⚡ Keyboard Shortcuts
Default shortcuts (customizable in Chrome settings):
- `Ctrl+Shift+F` / `Cmd+Shift+F` - Toggle focus mode
- `Ctrl+Shift+P` / `Cmd+Shift+P` - Start Pomodoro timer

### Advanced Settings

Access the Options page for advanced configuration:

1. **Blocked Sites Management**
   - Add/remove websites from block lists
   - Import/export block lists
   - Set temporary exceptions

2. **Notification Preferences**
   - Daily summary notifications
   - Focus mode reminders
   - Achievement notifications

3. **Data & Privacy**
   - Clear browsing data
   - Export your data
   - Configure data retention period

4. **Appearance**
   - Choose theme (Light/Dark/Auto)
   - Customize colors
   - Dashboard layout preferences

---

## 🔧 Troubleshooting

### Extension Not Working?

1. **Refresh the Extension**
   - Go to `chrome://extensions/`
   - Click the refresh icon on the Smart Focus card

2. **Check Permissions**
   - Ensure the extension has necessary permissions
   - Try reinstalling if permissions seem incorrect

3. **Clear Extension Data**
   - Right-click the extension icon
   - Select "Options"
   - Navigate to Data & Privacy
   - Clear cache and restart

### Common Issues

| Issue | Solution |
|-------|----------|
| Time not tracking | Ensure the extension has "all sites" permission |
| Focus mode not blocking | Check if sites are correctly added to block list |
| Dashboard not loading | Clear browser cache and reload |
| Keyboard shortcuts not working | Check for conflicts in `chrome://extensions/shortcuts` |

---

## 🛠️ Development

### Tech Stack

- **Frontend**: React, TypeScript, Tailwind CSS
- **Build Tool**: Vite
- **Storage**: Chrome Storage API
- **Analytics**: Custom implementation with Chrome APIs

### Project Structure

```
├── src/
│   ├── background/        # Background service worker
│   ├── content-scripts/   # Content scripts for page injection
│   ├── pages/            # React pages (Popup, Dashboard, Options)
│   ├── components/       # Reusable React components
│   ├── utils/           # Helper functions and utilities
│   └── types/           # TypeScript type definitions
├── public/
│   ├── manifest.json    # Extension manifest
│   ├── icons/          # Extension icons
│   └── rules.json      # Declarative net request rules
└── Smart-Focus-Extension/  # Pre-built extension folder
```

### Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 🙏 Acknowledgments

- Icons from [Heroicons](https://heroicons.com/)
- UI components inspired by [Tailwind UI](https://tailwindui.com/)

---

## 👨‍💻 Developer

**Developed by - kapilbamotriya**

[![GitHub](https://img.shields.io/badge/GitHub-kapilbamotriya5232-181717?style=for-the-badge&logo=github)](https://github.com/kapilbamotriya5232)
