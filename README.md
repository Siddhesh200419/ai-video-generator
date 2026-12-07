# ReelForge — AI-Powered Short Video Generator

<div align="center">

### Turn Your Ideas Into Engaging Short-Form Videos With AI

**ReelForge** is an AI-powered video generation platform that transforms text ideas into professional vertical videos with AI-generated scripts, realistic voiceovers, stunning visuals, and synchronized captions.

Built with **Next.js, React, Inngest, Remotion, and AWS**, ReelForge automates the complete video creation process.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-Lambda-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)

**AI-Powered | Automated Workflow | Multilingual | Cloud Rendering**

</div>

---

## Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Video Generation Pipeline](#-video-generation-pipeline)
- [How It Works](#-how-it-works)
- [Multilingual Support](#-multilingual-support)
- [Installation and Setup](#-installation-and-setup)
- [Environment Variables](#-environment-variables)
- [Database Setup](#-database-setup)
- [Running the Application](#-running-the-application)
- [Project Structure](#-project-structure)
- [Background Jobs and Recovery](#-background-jobs-and-recovery)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Current Limitations](#-current-limitations)

---

## Overview

ReelForge simplifies short-form video production by combining artificial intelligence, background job processing, and cloud-based video rendering.

Instead of manually writing scripts, recording audio, generating visuals, and editing videos, users can create complete videos through a guided workflow.

### What ReelForge Does

1. Generates AI-powered scripts from a user-provided topic.
2. Creates natural-sounding AI voiceovers.
3. Generates scene-specific AI images.
4. Produces synchronized captions using speech transcription.
5. Combines audio, images, animations, and captions.
6. Renders the final MP4 using Remotion on AWS Lambda.
7. Stores generated assets and videos in Amazon S3.
8. Allows users to preview, manage, and download their videos.

### Video Specifications

| Property | Value |
|---|---|
| Format | MP4 |
| Orientation | Vertical (9:16) |
| Resolution | 720 × 1280 |
| Frame Rate | 30 FPS |
| Duration | Based on narration timestamps |
| Script Length | 65–85 words |
| Scenes | Typically 5 |
| Languages | English, Hindi, Marathi |
| Rendering | Remotion + AWS Lambda |
| Storage | Amazon S3 |

---

## Key Features

### AI Script Generation

- Generate two different script options from a topic.
- Select the preferred script before video generation.
- Generate scripts based on the selected genre.
- Support multilingual script generation.
- Generate structured prompts for individual video scenes.

### AI Voiceover

- Generate voiceovers using Google Gemini.
- Choose from ten voice options.
- Preview locally stored voice samples.
- Generate narration according to the selected language.

### AI Image Generation

- Generate scene-specific images using FLUX Schnell.
- Create visual prompts automatically with Groq.
- Support different visual styles, including cinematic, anime, and watercolor.
- Store generated images in Amazon S3.

### Dynamic Captions

- Generate word-level timestamps using Deepgram.
- Synchronize captions with narration.
- Customize caption font, color, and position.
- Preview caption settings before generation.

### Cloud Video Rendering

- Render videos using Remotion.
- Execute rendering jobs on AWS Lambda.
- Apply pan and zoom effects to scene images.
- Combine narration, visuals, and synchronized captions.
- Export vertical MP4 videos.

### Background Processing

- Orchestrate generation using Inngest.
- Execute independent audio and image tasks in parallel.
- Track video generation progress.
- Retry temporary provider failures.
- Recover interrupted or undispatched jobs.

### Authentication and Dashboard

- Firebase email/password authentication.
- Google sign-in.
- User-specific video dashboard.
- Video history and status filtering.
- Video playback and downloading.
- Light and dark mode.
- Browser-saved creation drafts.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js 15, React 18 |
| Language | JavaScript |
| Styling | Tailwind CSS 4, Radix UI |
| Authentication | Firebase Authentication |
| Database | Neon PostgreSQL |
| ORM | Drizzle ORM |
| AI Script Generation | Groq |
| Voiceover Generation | Google Gemini |
| Image Generation | Cloudflare Workers AI, FLUX Schnell |
| Speech Transcription | Deepgram |
| Background Jobs | Inngest |
| Video Rendering | Remotion |
| Serverless Computing | AWS Lambda |
| Object Storage | Amazon S3 |
| Deployment | Vercel, Inngest Cloud, AWS |
| Testing | Automated tests with mocked providers |

---

## System Architecture

ReelForge follows an asynchronous, cloud-based architecture that separates user interaction, AI generation, background processing, data persistence, and video rendering.

```mermaid
flowchart TB

    subgraph CLIENT["PRESENTATION LAYER"]
        direction LR
        UI["Next.js Web Application"]
        AUTH["Firebase Authentication"]
        DASH["Video Dashboard"]
    end

    subgraph APPLICATION["APPLICATION LAYER"]
        direction LR
        API["Next.js API Routes"]
        DB["Neon PostgreSQL"]
        ORM["Drizzle ORM"]
    end

    subgraph ORCHESTRATION["BACKGROUND ORCHESTRATION"]
        direction TB
        INNGEST["Inngest Event-Driven Workflows"]
        JOBS["Job Execution & Retries"]
        RECOVERY["Scheduled Job Recovery"]
    end

    subgraph AI["AI GENERATION SERVICES"]
        direction LR
        GROQ["Groq<br/>Scripts & Scene Prompts"]
        GEMINI["Google Gemini<br/>Text-to-Speech"]
        FLUX["FLUX Schnell<br/>Scene Image Generation"]
        DEEPGRAM["Deepgram<br/>Word-Level Captions"]
    end

    subgraph CLOUD["CLOUD INFRASTRUCTURE"]
        direction LR
        S3["Amazon S3<br/>Media Storage"]
        REMOTION["Remotion<br/>Video Composition"]
        LAMBDA["AWS Lambda<br/>Distributed Rendering"]
    end

    USER(["User"]) --> UI

    UI <--> AUTH
    UI --> API
    API <--> ORM
    ORM <--> DB

    API --> INNGEST

    INNGEST --> JOBS
    RECOVERY --> INNGEST

    JOBS --> GROQ
    JOBS --> GEMINI
    JOBS --> FLUX
    JOBS --> DEEPGRAM

    GEMINI --> S3
    FLUX --> S3

    JOBS --> REMOTION
    S3 --> REMOTION
    REMOTION --> LAMBDA
    LAMBDA --> S3

    JOBS --> ORM
    LAMBDA -.-> JOBS

    S3 --> DASH
    DASH --> UI

    classDef client fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px
    classDef application fill:#ede9fe,stroke:#7c3aed,color:#4c1d95,stroke-width:2px
    classDef jobs fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef ai fill:#fce7f3,stroke:#db2777,color:#831843,stroke-width:2px
    classDef cloud fill:#dcfce7,stroke:#16a34a,color:#14532d,stroke-width:2px

    class UI,AUTH,DASH client
    class API,DB,ORM application
    class INNGEST,JOBS,RECOVERY jobs
    class GROQ,GEMINI,FLUX,DEEPGRAM ai
    class S3,REMOTION,LAMBDA cloud
```

### Architecture Highlights

- **Frontend:** Next.js provides the user interface and creation workflow.
- **Backend:** Next.js API routes handle requests, persistence, and job dispatch.
- **Orchestration:** Inngest manages long-running video generation workflows.
- **AI Layer:** Specialized AI providers generate text, narration, images, and captions.
- **Storage:** Amazon S3 stores generated media assets.
- **Rendering:** Remotion and AWS Lambda produce the final video.
- **Database:** Neon PostgreSQL stores user data, video metadata, progress, and job status.

---

## Video Generation Pipeline

The video generation pipeline executes audio and image generation in parallel to avoid unnecessary sequential processing.

Once both branches complete, Remotion combines the assets into a synchronized video.

```mermaid
flowchart TD

    START(["Start Video Generation"])

    INPUT["Topic, Script, Voice,<br/>Language & Visual Settings"]

    SAVE["Create Video Record<br/>Status: Pending"]

    EVENT["Dispatch Inngest Event<br/>generate-video-data"]

    RUN["Start Background Workflow<br/>Status: Generating"]

    SPLIT{"Parallel Asset<br/>Generation"}

    subgraph AUDIO["AUDIO & CAPTION PIPELINE"]
        direction TB

        TTS["Google Gemini<br/>Generate Voiceover"]

        UPLOAD_AUDIO["Amazon S3<br/>Upload Audio"]

        TRANSCRIBE["Deepgram<br/>Transcribe Narration"]

        CAPTIONS["Word-Level Captions<br/>& Timestamps"]

        TTS --> UPLOAD_AUDIO
        UPLOAD_AUDIO --> TRANSCRIBE
        TRANSCRIBE --> CAPTIONS
    end

    subgraph VISUAL["VISUAL GENERATION PIPELINE"]
        direction TB

        PROMPTS["Groq AI<br/>Generate Scene Prompts"]

        IMAGES["Cloudflare FLUX Schnell<br/>Generate Scene Images"]

        UPLOAD_IMAGES["Amazon S3<br/>Upload Scene Images"]

        PROMPTS --> IMAGES
        IMAGES --> UPLOAD_IMAGES
    end

    MERGE{"All Assets<br/>Ready?"}

    COMPOSE["Remotion Composition<br/>Images + Audio + Captions"]

    RENDER["AWS Lambda Rendering<br/>720 × 1280 | 30 FPS"]

    STORE["Save Rendered MP4<br/>Amazon S3"]

    COMPLETE["Update Database<br/>Status: Completed"]

    DOWNLOAD(["Preview & Download Video"])

    FAILED["Handle Failure<br/>Status: Failed"]

    START --> INPUT
    INPUT --> SAVE
    SAVE --> EVENT
    EVENT --> RUN

    RUN --> SPLIT

    SPLIT --> TTS
    SPLIT --> PROMPTS

    CAPTIONS --> MERGE
    UPLOAD_IMAGES --> MERGE

    MERGE -->|Yes| COMPOSE
    MERGE -->|Unrecoverable Failure| FAILED

    COMPOSE --> RENDER
    RENDER --> STORE
    STORE --> COMPLETE
    COMPLETE --> DOWNLOAD

    classDef start fill:#2563eb,stroke:#1d4ed8,color:#ffffff,stroke-width:2px
    classDef process fill:#dbeafe,stroke:#3b82f6,color:#1e40af,stroke-width:2px
    classDef audio fill:#f3e8ff,stroke:#9333ea,color:#581c87,stroke-width:2px
    classDef visual fill:#fce7f3,stroke:#db2777,color:#831843,stroke-width:2px
    classDef decision fill:#fef3c7,stroke:#f59e0b,color:#92400e,stroke-width:2px
    classDef cloud fill:#cffafe,stroke:#0891b2,color:#164e63,stroke-width:2px
    classDef success fill:#dcfce7,stroke:#16a34a,color:#14532d,stroke-width:2px
    classDef failure fill:#fee2e2,stroke:#dc2626,color:#991b1b,stroke-width:2px

    class START start
    class INPUT,SAVE,EVENT,RUN process
    class TTS,UPLOAD_AUDIO,TRANSCRIBE,CAPTIONS audio
    class PROMPTS,IMAGES,UPLOAD_IMAGES visual
    class SPLIT,MERGE decision
    class COMPOSE,RENDER,STORE cloud
    class COMPLETE,DOWNLOAD success
    class FAILED failure
```

### Pipeline Explanation

**1. Video Request**

The user selects a script, narrator, language, caption settings, and visual style.

**2. Job Creation**

The backend saves the video record in Neon PostgreSQL and dispatches an event to Inngest.

**3. Parallel AI Generation**

Two independent workflows prepare media assets:

- Audio branch: Gemini voiceover → S3 → Deepgram transcription.
- Visual branch: Groq scene prompts → FLUX Schnell images → S3.

**4. Asset Synchronization**

Rendering begins only after the required audio, caption, and image assets are available.

**5. Cloud Rendering**

Remotion combines the assets and renders the video through AWS Lambda.

**6. Final Storage**

The MP4 is saved to Amazon S3, and the database is updated with the final video URL.

**7. Playback**

The user can preview and download the generated video from the dashboard.

---

## How It Works

### Step 1: Enter a Topic

Start by entering a video topic or idea.

Choose:

- Video title
- Genre
- Language

ReelForge generates two scripts containing approximately 65–85 words each.

Select your preferred script.

### Step 2: Choose a Voice

Select a narrator from ten available voice samples.

Voice samples are stored locally, allowing users to preview them without additional text-to-speech API requests.

### Step 3: Customize Captions

Configure your video's captions:

- Font
- Color
- Position

A live preview displays the selected caption styling within a vertical video frame.

### Step 4: Select Visual Style

Choose the appearance of the generated visuals.

Available styles include cinematic, anime, watercolor, and other supported options.

### Step 5: Review Settings

Review all selected options before submitting the generation request.

### Step 6: Generate Video

ReelForge starts its asynchronous AI pipeline.

The progress page displays generation status and updates.

### Step 7: Download

After rendering completes, the generated video becomes available for playback and download.

---

## 🌐 Multilingual Support

ReelForge currently supports three languages.

| Language | Code | Script Format |
|---|---|---|
| English | `en` | English |
| Hindi | `hi` | Romanized Hindi (Hinglish) |
| Marathi | `mr` | Romanized Marathi (Marathlish) |

### Language Processing

The selected language is used during:

1. AI script generation.
2. Voiceover generation.
3. Speech transcription.

Hindi scripts are generated in conversational Hinglish, while Marathi scripts use Romanized Marathi.

Deepgram receives the corresponding language code for transcription.

**Note:** Hindi and Marathi captions may contain Devanagari text because transcription output is not guaranteed to preserve the Romanized script format.

---

## ⚙️ Installation and Setup

### Prerequisites

Before running ReelForge, ensure the following are available:

- Node.js 22
- npm
- Git
- Neon PostgreSQL database
- Firebase project
- Groq API key
- Google Gemini API key
- Cloudflare Workers AI credentials
- Deepgram API key
- AWS account
- Amazon S3 bucket
- Deployed Remotion Lambda function
- Inngest development server

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd reelforge
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create an environment file:

```bash
touch .env.local
```

Add the required credentials described below.

---

## Environment Variables

Create `.env.local` in the project root.

```dotenv
# Database
DATABASE_URL=your-neon-connection-string

# Firebase Authentication
NEXT_PUBLIC_FIREBASE_API_KEY=your-firebase-web-api-key

# AI Providers
GROQ_API_KEY=your-groq-api-key
GEMINI_API_KEY=your-gemini-api-key

# Cloudflare Workers AI
CLOUDFLARE_ACCOUNT_ID=your-cloudflare-account-id
CLOUDFLARE_API_TOKEN=your-cloudflare-api-token

# Speech Transcription
DEEPGRAM_API_KEY=your-deepgram-api-key

# AWS and Remotion
REMOTION_AWS_ACCESS_KEY_ID=your-aws-access-key-id
REMOTION_AWS_SECRET_ACCESS_KEY=your-aws-secret-access-key

AWS_SERVE_URL=your-deployed-remotion-site-url

# Asset Storage
ASSET_BUCKET=your-s3-bucket
ASSET_REGION=us-east-1

# Rate limiting (optional — omit both to disable the limiter)
UPSTASH_REDIS_REST_URL=your-upstash-rest-url
UPSTASH_REDIS_REST_TOKEN=your-upstash-rest-token
```

### Optional Configuration

| Variable | Default | Description |
|---|---|---|
| `GROQ_SCRIPT_MODEL` | `openai/gpt-oss-120b` | AI model for script generation |
| `GROQ_PROMPT_MODEL` | `openai/gpt-oss-20b` | AI model for scene prompts |
| `IMAGE_CONCURRENCY` | `3` | Maximum simultaneous image requests |
| `RENDER_CONCURRENCY` | `8` | Parallel Lambda render chunks |

### Firebase Configuration

Update:

```text
config/firebaseConfig.jsx
```

Configure your Firebase project settings and enable:

- Email/password authentication
- Google authentication

Only the Firebase API key is currently loaded from the environment. The remaining Firebase configuration values are defined in the configuration file.

### Security Notes

- Never commit `.env.local` to Git.
- Keep provider API keys server-side.
- Do not expose private credentials through `NEXT_PUBLIC_` variables.
- Use dedicated AWS credentials with limited permissions.
- Rotate credentials if they are accidentally exposed.

---

## Database Setup

ReelForge uses Neon PostgreSQL with Drizzle ORM.

### Database Schema

The main tables are:

| Table | Description |
|---|---|
| `users` | User information |
| `video_data` | Video metadata, assets, settings, status, and progress |

### Apply Schema

```bash
npx drizzle-kit push
```

Review proposed schema changes before applying them to an existing database.

### Open Drizzle Studio

```bash
npx drizzle-kit studio
```

The active database schema is located at:

```text
configs/schema.js
```

---

## Running the Application

ReelForge requires both the Next.js application and the Inngest development server.

### Terminal 1 — Start Next.js

```bash
npm run dev
```

Application URL:

```text
http://localhost:3000
```

### Terminal 2 — Start Inngest

```bash
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

Inngest dashboard:

```text
http://localhost:8288
```

### Local Development Workflow

```mermaid
flowchart LR

    DEV["Developer"]

    NEXT["Next.js<br/>Port 3000"]

    INNGEST["Inngest Dev Server<br/>Port 8288"]

    CLOUD["External AI &<br/>Cloud Services"]

    DB["Neon PostgreSQL"]

    DEV --> NEXT
    NEXT <--> INNGEST
    NEXT <--> DB
    INNGEST <--> CLOUD
    INNGEST <--> DB

    classDef developer fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef service fill:#f3e8ff,stroke:#9333ea,color:#581c87
    classDef external fill:#dcfce7,stroke:#16a34a,color:#14532d

    class DEV developer
    class NEXT,INNGEST service
    class CLOUD,DB external
```

Both development servers must remain running for local video generation.

### Docker Compose

The repository also includes Docker Compose configuration.

Start the services using:

```bash
docker compose up
```

The Compose setup expects both `.env` and `.env.local`.

Docker Compose runs the local application services but does not provision the external AI providers, database, S3 bucket, or Remotion deployment.

---

## Project Structure

```text
ReelForge/
│
├── app/
│   ├── (main)/
│   │   ├── dashboard/
│   │   ├── create-new/
│   │   └── ...
│   │
│   ├── api/
│   │   ├── inngest/
│   │   │   └── function.js
│   │   └── ...
│   │
│   └── _components/
│       └── RemotionComposition.jsx
│
├── components/
│   └── creation/
│
├── _context/
│
├── config/
│   ├── firebaseConfig.jsx
│   └── ...
│
├── configs/
│   ├── schema.js
│   └── ...
│
├── drizzle/
│
├── inngest/
│
├── lib/
│
├── public/
│   └── voices/
│
├── remotion/
│   └── index.js
│
├── tests/
│
├── SETUP.md
├── package.json
└── README.md
```

### Important Directories

| Directory | Purpose |
|---|---|
| `app/(main)/` | Video creation, dashboard, library, and playback |
| `app/api/` | Application API endpoints |
| `app/_components/` | Video composition components |
| `components/creation/` | Shared creation UI |
| `_context/` | Authentication and draft state |
| `config/` | AI and Firebase configuration |
| `configs/` | Database connection and schema |
| `drizzle/` | Database migrations |
| `inngest/` | Inngest client |
| `lib/` | Utilities and workflow helpers |
| `public/voices/` | Local voice samples |
| `remotion/` | Remotion composition registration |
| `tests/` | Automated tests |

---

## Background Jobs and Recovery

ReelForge uses Inngest to coordinate generation workflows, handle transient failures, and recover interrupted jobs.

### Video Job Lifecycle

```mermaid
stateDiagram-v2

    [*] --> Pending: Video request saved

    Pending --> Generating: Inngest starts job

    Generating --> Generating: Generate assets
    Generating --> Generating: Render video

    Generating --> Completed: Rendering succeeds
    Generating --> Failed: Unrecoverable error or timeout

    Pending --> Pending: Recovery event dispatched

    Pending --> Failed: Pending timeout

    Completed --> [*]
    Failed --> [*]
```

### Job Statuses

| Status | Description |
|---|---|
| `pending` | Video record created, awaiting execution |
| `generating` | AI generation or rendering in progress |
| `completed` | MP4 successfully generated |
| `failed` | Generation failed or timed out |

### Recovery Mechanism

The `recover-video-jobs` function runs every minute.

Its responsibilities include:

- Detecting pending jobs older than one minute.
- Redispatching qualifying jobs with the same event ID.
- Marking stale pending jobs as failed.
- Applying a safety timeout to long-running generating jobs.
- Preventing late updates from modifying completed or failed records.

### Recovery and Timeout Rules

| Mechanism | Behavior |
|---|---|
| Pending redispatch | After 1 minute |
| Recovery schedule | Every minute |
| Pending expiration | 30 minutes |
| Generating safety timeout | 2 hours from creation |
| Rendering deadline | 15 minutes |
| Render progress polling | Durable 5-second waits |

### Rendering Progress

Rendering starts when generation progress reaches approximately 65%.

After that point, progress updates are based on Remotion rendering progress.

The application periodically checks the database to display the latest status.

### Failure Handling

Temporary provider and upload failures use retry handling.

If retries are exhausted or an unrecoverable error occurs, the video is marked as failed.

Completed and failed records are protected against late pipeline updates.

---

## Testing

ReelForge includes automated tests for generation workflows and job recovery.

### Run Tests

```bash
npm test
```

### Run Linting

```bash
npm run lint
```

### Create Production Build

```bash
npm run build
```

### Start Production Server

```bash
npm start
```

### Test Coverage Areas

The existing test suite covers:

- Voice direction
- Scene prompt generation
- Provider failure handling
- Rendering deadlines
- Workflow replay after restart
- Recovery from failed event dispatch

Tests use mocked services and do not generate real cloud assets or render actual videos.

---

## Deployment

ReelForge uses multiple cloud services in production.

### Deployment Architecture

```mermaid
flowchart TB

    USER(["End User"])

    subgraph VERCEL["▲ VERCEL"]
        WEB["Next.js Application"]
        API["Next.js API Routes"]
    end

    subgraph INNGEST_CLOUD["INNGEST CLOUD"]
        WORKFLOW["Video Generation Workflow"]
        RECOVERY["Scheduled Recovery Jobs"]
    end

    subgraph PROVIDERS["AI PROVIDERS"]
        GROQ["Groq"]
        GEMINI["Google Gemini"]
        FLUX["Cloudflare Workers AI"]
        DG["Deepgram"]
    end

    subgraph AWS["AMAZON WEB SERVICES"]
        LAMBDA["Remotion AWS Lambda"]
        S3["Amazon S3"]
    end

    DB[("Neon PostgreSQL")]

    USER <--> WEB

    WEB --> API

    API <--> DB
    API --> WORKFLOW

    RECOVERY --> WORKFLOW

    WORKFLOW --> GROQ
    WORKFLOW --> GEMINI
    WORKFLOW --> FLUX
    WORKFLOW --> DG

    WORKFLOW <--> DB

    WORKFLOW --> S3
    WORKFLOW --> LAMBDA

    LAMBDA --> S3

    S3 --> WEB

    classDef frontend fill:#dbeafe,stroke:#2563eb,color:#1e40af,stroke-width:2px
    classDef workflow fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef ai fill:#fce7f3,stroke:#db2777,color:#831843,stroke-width:2px
    classDef aws fill:#dcfce7,stroke:#16a34a,color:#14532d,stroke-width:2px
    classDef database fill:#ede9fe,stroke:#7c3aed,color:#4c1d95,stroke-width:2px

    class USER,WEB,API frontend
    class WORKFLOW,RECOVERY workflow
    class GROQ,GEMINI,FLUX,DG ai
    class LAMBDA,S3 aws
    class DB database
```

### Deployment Steps

**1. Deploy Next.js**

Deploy the application to Vercel.

Configure all required environment variables.

**2. Configure Inngest Cloud**

Add the production credentials:

```dotenv
INNGEST_EVENT_KEY=your-inngest-event-key
INNGEST_SIGNING_KEY=your-inngest-signing-key
```

Register the production endpoint:

```text
https://your-domain/api/inngest
```

Verify the registration of:

```text
generate-video-data
recover-video-jobs
```

**3. Deploy Remotion**

Deploy the Remotion Lambda function and site containing the video composition.

Entry point:

```text
remotion/index.js
```

Set:

```dotenv
AWS_SERVE_URL=your-deployed-remotion-site-url
```

**4. Configure Amazon S3**

Configure the storage bucket for generated assets.

Ensure audio and image URLs are accessible to the services that require them.

**5. Verify the Production Workflow**

Test:

- Authentication
- Script generation
- Voice generation
- Image generation
- Caption transcription
- Video rendering
- Video storage
- Playback and downloading
- Background job recovery

For detailed deployment guidance, refer to [SETUP.md](SETUP.md).

---

## Current Limitations

The following limitations apply to the current implementation.

### Rendering Controls

Playback speed, mood, and film grain controls are available in the creation interface, but their values are not currently passed to the final rendering composition.

### Caption Presets

Caption font, color, and position are applied during rendering.

However, some decorative caption presets displayed in the editor are not fully reproduced in the exported MP4.

### Multilingual Captions

Hindi and Marathi scripts use Roman letters, but Deepgram transcription may return Devanagari captions.

### Cloud Dependency

Local video generation still requires external AI services, cloud storage, and a deployed Remotion rendering environment.

### Asset Cleanup

Deleting a video removes its database record and attempts to remove its generated audio and scene images.

The rendered MP4 is not deleted by the current deletion endpoint.

Final MP4 retention depends on the rendering bucket's lifecycle policy.

### Rendering Region

Asset storage defaults to `us-east-1`.

The rendering pipeline currently uses this AWS region explicitly.

---

## Future Enhancements

Potential future improvements include:

- Fully consistent Romanized Hindi and Marathi captions.
- Additional regional language support.
- Expanded voice customization.
- Background music support.
- Fully functional playback speed and mood controls.
- Additional video aspect ratios.
- Enhanced caption animation presets.
- Improved video rendering customization.
- More advanced AI-generated visual transitions.
- Video asset lifecycle management.
- Real-time progress delivery without polling.
- Video regeneration and editing capabilities.

---

## Additional Documentation

For detailed AWS configuration, Remotion deployment, environment setup, and troubleshooting, see:

[**SETUP.md — Project Setup Guide**](SETUP.md)

---

<div align="center">

## ReelForge

### From a Simple Idea to a Complete AI-Generated Video

**Powered by Next.js • Groq • Gemini • FLUX • Deepgram • Inngest • Remotion • AWS**

Built to make short-form video creation faster, simpler, and more accessible.

⭐ Star the repository if you find this project useful.

</div>