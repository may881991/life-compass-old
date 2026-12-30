const crypto = require('crypto');
const { Firestore } = require('@google-cloud/firestore');

// Initializes Firestore for the Life Compass project ("life-compass-6b66a").
// USER_ID is a standard UUID/GUID; set LIFE_COMPASS_AUTH_UID to a real Firebase Auth UID
// from Authentication -> Users so this seed data loads when signing into the app.
const db = new Firestore({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'life-compass-6b66a',
});

const USER_ID = process.env.LIFE_COMPASS_USER_UUID || crypto.randomUUID();
const AUTH_UID = process.env.LIFE_COMPASS_AUTH_UID || 'demo_firebase_auth_uid';
const NOW_ISO = new Date().toISOString();
const TODAY_ISO = NOW_ISO.slice(0, 10);

async function initializeDatabase() {
  console.log(`Initializing Life Compass Firestore collections for userId (UUID): ${USER_ID}...`);

  const userRef = db.collection('users').doc(USER_ID);

  // 1. Root User Document: users/{userId} (UUID/GUID)
  await userRef.set({
    userId: USER_ID,
    authUid: AUTH_UID,
    email: process.env.LIFE_COMPASS_EMAIL || 'alex@example.com',
    createdAt: NOW_ISO,
    schemaVersion: 2,
    updatedAt: new Date(),
    profile: {
      displayName: 'Alex Rivera',
      photoUrl: '',
      language: 'English',
      timezone: 'Asia/Bangkok',
      plan: 'premium',
      interests: ['Business', 'Personal Development', 'Finance', 'Health & Wellbeing'],
      onboardingCompleted: true,
      theme: 'light',
      dashboardWidgets: [
        { id: 'oneStep', label: 'One Important Step', visible: true },
        { id: 'topPriorities', label: "Today's Top 3 Priorities", visible: true },
        { id: 'activeGoals', label: 'Active Goals Progress', visible: true },
        { id: 'habits', label: 'Habit Check-In', visible: true },
        { id: 'deadlines', label: 'Upcoming Deadlines', visible: true },
        { id: 'astrology', label: 'Personal Astrology Pulse', visible: true },
        { id: 'reflection', label: 'Daily Reflection Prompt', visible: true },
      ],
      privacy: {
        aiAccessVision: true,
        aiAccessGoals: true,
        aiAccessTasks: true,
        aiAccessHabits: true,
        aiAccessJournal: false,
        aiAccessAstrology: true,
        showAstrologyOnDashboard: true,
      },
      notifications: {
        dailyReminder: true,
        dailyReminderTime: '08:00',
        habitReminders: true,
        moonPhaseAlerts: true,
        goalDeadlines: true,
      },
    },
    birthProfile: {
      enabled: true,
      birthDate: '1994-05-14',
      birthTime: '09:30',
      birthTimeUnknown: false,
      city: 'Bangkok',
      country: 'Thailand',
      latitude: 13.7563,
      longitude: 100.5018,
      utcOffsetHours: 7,
    },
    vision: {
      visionStatement: 'Build calm, durable impact across six focused ventures and achieve financial and creative freedom by 2027.',
      missionStatement: 'Turn clear weekly priorities into steady, unhurried execution.',
      coreValues: ['Clarity', 'Craftsmanship', 'Consistency', 'Wellbeing'],
      dailyIntention: 'Advance one meaningful milestone across my 2027 projects with calm focus.',
      visionBoard: [
        {
          id: 'vb_2027_freedom',
          title: '2027 Studio & Product Ecosystem',
          caption: 'Six running projects aligned with clear milestones and sustainable rhythm.',
          category: 'Business',
        },
      ],
    },
    mindMap: {
      nodes: [
        { id: 'mm_vision', type: 'vision', label: '2027 North Star Vision', x: 250, y: 40 },
        { id: 'mm_goal_1', type: 'goal', label: 'Scale Core Product Suite', linkedId: 'goal_2027_business', x: 100, y: 180 },
        { id: 'mm_goal_2', type: 'goal', label: '2027 Financial & Health Mastery', linkedId: 'goal_2027_growth', x: 400, y: 180 },
      ],
      edges: [
        { id: 'edge_1', source: 'mm_vision', target: 'mm_goal_1' },
        { id: 'edge_2', source: 'mm_vision', target: 'mm_goal_2' },
      ],
    },
    worldMapPositions: {},
  });

  // 2. 2027 Goals: users/{userId}/goals/{goalId}
  const goals = [
    {
      id: 'goal_2027_business',
      userId: USER_ID,
      title: 'Launch & Scale Flagship IT Products by 2027',
      description: 'Ship and grow core digital platforms with reliable recurring revenue.',
      category: 'Business',
      horizon: 'Yearly',
      targetDate: '2027-09-30',
      priority: 'High',
      status: 'In Progress',
      progress: 30,
      successCriteria: [
        { id: 'sc_1', text: 'Ship production v1 for flagship products', done: true },
        { id: 'sc_2', text: 'Reach 1,000 active recurring users', done: false },
      ],
      createdAt: NOW_ISO,
      updatedAt: new Date(),
    },
    {
      id: 'goal_2027_growth',
      userId: USER_ID,
      title: '2027 Financial Freedom & Calm Energy',
      description: 'Build strong savings runway and sustainable daily health habits.',
      category: 'Finance',
      horizon: 'Yearly',
      targetDate: '2027-12-31',
      priority: 'High',
      status: 'On Track',
      progress: 25,
      successCriteria: [
        { id: 'sc_3', text: 'Maintain 12-month operating reserve', done: false },
      ],
      createdAt: NOW_ISO,
      updatedAt: new Date(),
    },
  ];

  for (const goal of goals) {
    await userRef.collection('goals').doc(goal.id).set(goal);
  }

  // 3. Six Running Projects: users/{userId}/projects/{projectId}
  const projects = [
    { id: 'proj_01', goalId: 'goal_2027_business', title: 'Project 01 — Life Compass Platform', targetDate: '2027-03-31' },
    { id: 'proj_02', goalId: 'goal_2027_business', title: 'Project 02 — Client Web Portal', targetDate: '2027-05-30' },
    { id: 'proj_03', goalId: 'goal_2027_business', title: 'Project 03 — Mobile Companion App', targetDate: '2027-07-31' },
    { id: 'proj_04', goalId: 'goal_2027_growth', title: 'Project 04 — Automation & AI Workflows', targetDate: '2027-08-31' },
    { id: 'proj_05', goalId: 'goal_2027_growth', title: 'Project 05 — Investment & Cashflow System', targetDate: '2027-10-31' },
    { id: 'proj_06', goalId: 'goal_2027_growth', title: 'Project 06 — Personal Knowledge Base', targetDate: '2027-12-15' },
  ];

  for (const p of projects) {
    await userRef.collection('projects').doc(p.id).set({
      id: p.id,
      userId: USER_ID,
      goalId: p.goalId,
      title: p.title,
      description: 'Active running project tracked on the 2027 World Mind Map.',
      status: 'Active',
      targetDate: p.targetDate,
      milestones: [
        { id: `ms_${p.id}_1`, title: 'Finalize architecture & scope', completed: true, dueDate: p.targetDate },
        { id: `ms_${p.id}_2`, title: 'Deliver next core release', completed: false, dueDate: p.targetDate },
      ],
      notes: '',
      createdAt: NOW_ISO,
      updatedAt: new Date(),
    });
  }

  // 4. Tasks: users/{userId}/tasks/{taskId}
  await userRef.collection('tasks').doc('task_one_step').set({
    id: 'task_one_step',
    userId: USER_ID,
    title: 'Review milestones across all 6 running projects',
    description: 'Confirm the single most important deliverable for this week.',
    goalId: 'goal_2027_business',
    projectId: 'proj_01',
    dueDate: TODAY_ISO,
    priority: 'High',
    effortMinutes: 30,
    completed: false,
    isTopPriority: true,
    isOneStep: true,
    createdAt: NOW_ISO,
    updatedAt: new Date(),
  });

  // 5. Habits: users/{userId}/habits/{habitId}
  await userRef.collection('habits').doc('habit_morning_focus').set({
    id: 'habit_morning_focus',
    userId: USER_ID,
    name: '90-Minute Morning Deep Work',
    category: 'Focus',
    targetDaysPerWeek: 5,
    reminderTime: '08:30',
    createdAt: NOW_ISO,
    updatedAt: new Date(),
  });

  // 6. Habit Logs: users/{userId}/habitLogs/{habitId}_{YYYY-MM-DD}
  const habitLogId = `habit_morning_focus_${TODAY_ISO}`;
  await userRef.collection('habitLogs').doc(habitLogId).set({
    userId: USER_ID,
    habitId: 'habit_morning_focus',
    date: TODAY_ISO,
    completed: true,
    updatedAt: new Date(),
  });

  // 7. Journal Entries: users/{userId}/journalEntries/{entryId}
  await userRef.collection('journalEntries').doc('journal_starter_01').set({
    id: 'journal_starter_01',
    userId: USER_ID,
    date: TODAY_ISO,
    type: 'Daily',
    title: 'Mapping My 2027 Direction',
    content: 'Organizing my six running projects onto a single visual map brings clarity to what matters most today.',
    gratitude: ['Clear focus', 'Steady momentum', 'Supportive collaborators'],
    mood: 'Grounded',
    energy: 4,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  });

  // 8. AI Coach Conversations: users/{userId}/aiConversations/{conversationId}
  await userRef.collection('aiConversations').doc('conv_starter_01').set({
    id: 'conv_starter_01',
    userId: USER_ID,
    title: '2027 Project Balance Check-in',
    messages: [
      {
        id: 'msg_1',
        role: 'assistant',
        content: 'Welcome to Life Compass. Which of your six running projects deserves your calmest focus today?',
        timestamp: NOW_ISO,
      },
    ],
    updatedAt: NOW_ISO,
  });

  console.log('All Life Compass collections & subcollections initialized successfully!');
}

initializeDatabase().catch((err) => {
  console.error('Failed to initialize Life Compass Firestore:', err);
  process.exit(1);
});
