'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  BookOpen, 
  MessageSquare, 
  CheckCircle, 
  AlertCircle, 
  Award, 
  BarChart3, 
  Code2, 
  Plus, 
  Copy, 
  Check, 
  Shield, 
  Clock, 
  Send, 
  Play, 
  Terminal, 
  FileText, 
  ChevronRight, 
  ChevronLeft, 
  RefreshCw, 
  ExternalLink, 
  Flame, 
  Lock, 
  UserCheck, 
  AlertTriangle,
  ClipboardCheck,
  Folder,
  FolderKanban,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  Bell,
  Trash2,
  Download,
  Edit3,
  Pin,
  UserMinus,
  Settings as SettingsIcon,
  Share2,
  Search,
  Archive,
  Eye,
  EyeOff,
  X,
  CheckCheck,
  BarChart2,
  CheckCircle2,
  Activity,
  ArrowLeft,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeft,
  LogOut,
} from 'lucide-react';
import { CortexLogo } from '@/components/brand/CortexLogo';
import { ClassroomRealtimeClient, ConnectionState } from '@/lib/classroom/realtime-client';
import { ClassroomRealtimeEvent } from '@/lib/classroom/protocol';
import { ResourceBranchingCard } from '@/components/classroom/ResourceBranchingCard';
import { TeamsTab } from '@/components/classroom/teams/TeamsTab';
import { ExaminationsTab } from '@/components/classroom/exams/ExaminationsTab';
import { NotificationCenter } from '@/components/classroom/NotificationCenter';
import { ClassroomNav, ClassroomTab } from '@/components/classroom/ClassroomNav';
import { 
  useClassroomFullscreen, 
  requestBrowserFullscreen, 
  exitBrowserFullscreen, 
  enableImmersiveLayout, 
  disableImmersiveLayout 
} from '@/lib/classroom/useClassroomFullscreen';
import { 
  Classroom, 
  Assignment, 
  Submission, 
  Announcement, 
  ClassroomMessage, 
  ClassroomMember, 
  LiveClassSession, 
  ClassroomResource, 
  LeaderboardEntry,
  ClassroomAnalytics,
  Notification
} from '@/lib/classroom/models';
import { getClientGeminiKey } from '@/lib/classroom/ai-client';

export default function ClassroomHubPage() {
  const router = useRouter();

  // Classroom Immersive & Fullscreen Management
  const {
    isImmersive,
    isFullscreen,
    isExiting,
    needsRecovery,
    toggleFullscreen,
    requestFullscreen,
    exitFullscreen,
    retryFullscreen,
    dismissRecovery,
    handleExitToIDE: hookExitToIDE,
  } = useClassroomFullscreen({
    autoImmersive: true,
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const handleExitToIDE = async () => {
    await hookExitToIDE();
    window.location.href = '/ide';
  };

  // Active Role & User Persona
  const [currentUserRole, setCurrentUserRole] = useState<'teacher' | 'student' | 'admin'>('student');
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentUserName, setCurrentUserName] = useState<string>('');
  const [currentUserEmail, setCurrentUserEmail] = useState<string>('');

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', role: 'student' as 'teacher' | 'student' });
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then(res => {
        if (!res.ok) throw new Error('Unauthenticated');
        return res.json();
      })
      .then(data => {
        if (data?.user) {
          setCurrentUserId(data.user.id);
          setCurrentUserName(data.user.name);
          setCurrentUserEmail(data.user.email);
          setCurrentUserRole(data.user.role);
          setProfileLoaded(true);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('cortex_user', JSON.stringify({
              id: data.user.id,
              name: data.user.name,
              email: data.user.email,
              role: data.user.role,
            }));
          }
        } else {
          throw new Error('Invalid user payload');
        }
      })
      .catch(() => {
        router.replace('/login?redirect=/classroom');
      });
  }, [router]);


  const handleSaveProfile = async () => {
    const trimmedName = profileForm.name.trim();
    if (!trimmedName) {
      if (typeof showToast !== 'undefined') showToast('Name is required');
      return;
    }

    try {
      const res = await fetch('/api/v1/auth/me', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name: trimmedName }),
      });
      const data = await res.json();
      if (!res.ok || !data?.user) {
        if (typeof showToast !== 'undefined') showToast(data?.error || 'Failed to update profile');
        return;
      }

      const updatedUser = data.user;
      localStorage.setItem('cortex_user', JSON.stringify(updatedUser));
      localStorage.setItem('cortex_user_profile', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('cortex-auth-changed'));

      setCurrentUserId(updatedUser.id);
      setCurrentUserName(updatedUser.name);
      setCurrentUserEmail(updatedUser.email);
      setCurrentUserRole(updatedUser.role);
      setIsProfileModalOpen(false);
      if (typeof showToast !== 'undefined') showToast('Profile updated');
    } catch {
      if (typeof showToast !== 'undefined') showToast('Network error updating profile');
    }
  };


  // Classroom data
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationWrapperRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'stream' | 'people' | 'assignments' | 'examinations' | 'teams' | 'grades' | 'resources' | 'leaderboard' | 'analytics' | 'settings'>('stream');
  const [isLoading, setIsLoading] = useState(true);

  // Sub-data for selected classroom
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [messages, setMessages] = useState<ClassroomMessage[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [members, setMembers] = useState<ClassroomMember[]>([]);
    const [liveSession, setLiveSession] = useState<LiveClassSession | null>(null);
  const [resources, setResources] = useState<ClassroomResource[]>([]);
  const classroomTabs = useMemo<ClassroomTab[]>(() => {
    const baseTabs: ClassroomTab[] = [
      { id: 'stream', label: 'Stream', icon: MessageSquare },
      { id: 'people', label: 'People', icon: Users },
      { id: 'assignments', label: 'Assignments', icon: FileText },
      { id: 'examinations', label: 'Examinations', icon: ClipboardCheck },
      { id: 'teams', label: 'Project Teams', icon: FolderKanban },
      { id: 'grades', label: 'Grades & Feedback', icon: Award },
      { id: 'resources', label: 'Resources', icon: Folder, count: resources?.length ?? 0 },
      { id: 'leaderboard', label: 'Leaderboard', icon: Flame },
    ];

    if (currentUserRole === 'teacher') {
      baseTabs.push(
        { id: 'analytics', label: 'Teacher Analytics', icon: BarChart2 },
        { id: 'settings', label: 'Class Settings', icon: SettingsIcon },
      );
    }

    return baseTabs;
  }, [resources?.length, currentUserRole]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [analytics, setAnalytics] = useState<ClassroomAnalytics | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // WebSocket Connection State
  const [connectionState, setConnectionState] = useState<ConnectionState>('DISCONNECTED');
  const realtimeClientRef = useRef<ClassroomRealtimeClient | null>(null);

  // Modals & UI States
  const [isCreateClassModalOpen, setIsCreateClassModalOpen] = useState(false);
  const [isJoinClassModalOpen, setIsJoinClassModalOpen] = useState(false);
  const [isCreateAsgModalOpen, setIsCreateAsgModalOpen] = useState(false);
  const [isCreateResourceModalOpen, setIsCreateResourceModalOpen] = useState(false);

  const [newResourceForm, setNewResourceForm] = React.useState({ name: '', type: 'link', url: '', description: '' });
  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/resources`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ...newResourceForm,
          unit: 'General'
        }),
      });
      const data = await res.json();
      if (res.ok && data.resource) {
        setIsCreateResourceModalOpen(false);
        setNewResourceForm({ name: '', type: 'link', url: '', description: '' });
        showToast('Resource added successfully');
        setResources(prev => [data.resource, ...prev]);
      } else {
        showToast(data.error || 'Failed to add resource');
      }
    } catch {
      showToast('Error adding resource');
    }
  };

  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [studentCodeInput, setStudentCodeInput] = useState<string>('');
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [lastSubmissionResult, setLastSubmissionResult] = useState<any | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Deep Link & Assessment Launch State
  const [deepLinkLaunchToken, setDeepLinkLaunchToken] = useState<string | null>(null);
  const [deepLinkExamId, setDeepLinkExamId] = useState<string | null>(null);

  // Announcement Edit/Delete state
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [editAnnTitle, setEditAnnTitle] = useState('');
  const [editAnnContent, setEditAnnContent] = useState('');
  const [editAnnPinned, setEditAnnPinned] = useState(false);
  const [annToDelete, setAnnToDelete] = useState<Announcement | null>(null);

  // Member Management State
  const [memberToRemove, setMemberToRemove] = useState<ClassroomMember | null>(null);
  const [searchMemberQuery, setSearchMemberQuery] = useState('');

  // Assignment Filtering State (LeetCode-style Problem Catalog)
  const [asgSearchQuery, setAsgSearchQuery] = useState('');
  const [asgDifficultyFilter, setAsgDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [asgStatusFilter, setAsgStatusFilter] = useState<'all' | 'solved' | 'unsolved'>('all');
  const [classSummary, setClassSummary] = useState<{ headline: string; bullets: string[] } | null>(null);
  const [isLoadingClassSummary, setIsLoadingClassSummary] = useState(false);

  // Classroom Archive Confirmation
  const [isConfirmArchiveOpen, setIsConfirmArchiveOpen] = useState(false);

  // Form Inputs
  const [newChatText, setNewChatText] = useState('');
  const [annCommentInputs, setAnnCommentInputs] = useState<Record<string, string>>({});
  const [activeChatUserId, setActiveChatUserId] = useState<string | null>(null);
  const activeChatUserIdRef = useRef<string | null>(null);
  const chatMessagesContainerRef = useRef<HTMLDivElement | null>(null);
  const [isChatExpanded, setIsChatExpanded] = useState(false);
  const [isChatPinned, setIsChatPinned] = useState(false);
  useEffect(() => {
    activeChatUserIdRef.current = activeChatUserId;
  }, [activeChatUserId]);

  // Auto-scroll chat to bottom strictly within its own scroll container
  useEffect(() => {
    if (chatMessagesContainerRef.current) {
      chatMessagesContainerRef.current.scrollTop = chatMessagesContainerRef.current.scrollHeight;
    }
  }, [messages, activeChatUserId, isChatExpanded]);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnContent, setNewAnnContent] = useState('');
  const [newAnnPinned, setNewAnnPinned] = useState(false);
  const [joincodeInput, setJoinCodeInput] = useState('');
  const [createClassForm, setCreateClassForm] = useState({
    name: '',
    subject: 'Computer Science',
    coursecode: 'CS-301',
    section: 'Sec 01',
    description: '',
  });

  // Settings tab form state
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    coursecode: '',
    section: '',
    subject: '',
    academicYear: '2025-2026',
    description: '',
    joinEnabled: true,
    allowStudentPosting: true,
    allowStudentMessaging: true,
    presenceVisibility: true,
    memberVisibility: true,
    defaultAIPolicy: 'hints_only' as 'full' | 'hints_only' | 'explain_only' | 'disabled',
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [createAsgForm, setCreateAsgForm] = useState({
    title: '',
    description: '',
    instructions: '',
    language: 'python',
    startercode: '# Write code here\n',
    difficulty: 'Intermediate',
    maxMarks: 100,
    aiPolicy: 'hints_only',
    testInput1: '4\n2 7 11 15\n9',
    testOutput1: '0 1',
    testInput2: '5\n-1 -2 -3 -4 -5\n-8',
    testOutput2: '2 4',
  });

  // Grading states (for teacher)
  const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null);
  const [gradingScoreInput, setGradingScoreInput] = useState<number>(100);
  const [gradingFeedbackInput, setGradingFeedbackInput] = useState<string>('');
  const [isSavingGrade, setIsSavingGrade] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((c) => (c === msg ? null : c)), 4000);
  };



  // Auth Headers helper with session token fallback
  const getAuthHeaders = () => {
    let sessionId = '';
    try {
      sessionId = localStorage.getItem('cortex_session_id') || '';
    } catch {}
    return {
      'Content-Type': 'application/json',
      'x-user-id': currentUserId,
      'x-user-role': currentUserRole,
      'x-user-name': currentUserName,
      'x-user-email': currentUserEmail,
      ...(sessionId ? { 'x-session-id': sessionId } : {}),
    };
  };

  // Fetch Classrooms List
  const fetchClassrooms = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/v1/classrooms', {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (Array.isArray(data.classrooms)) {
        setClassrooms(data.classrooms);
        if (data.classrooms.length > 0 && !selectedClassroom) {
          const qRoom = typeof window !== 'undefined'
            ? (new URLSearchParams(window.location.search).get('classroomId') || new URLSearchParams(window.location.search).get('roomId'))
            : null;
          const matchingRoom = qRoom
            ? data.classrooms.find((c: Classroom) => c.id === qRoom || c.id.toUpperCase() === qRoom.toUpperCase())
            : null;
          setSelectedClassroom(matchingRoom || data.classrooms[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load classrooms', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Notifications
  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/v1/notifications', {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      console.error('Failed to load notifications', err);
    }
  };

  // Mark all notifications as read
  const handleMarkAllNotificationsRead = async () => {
    try {
      await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ markAll: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: Date.now() })));
      showToast('All notifications marked as read');
    } catch {
      showToast('Failed to mark notifications');
    }
  };

  // Mark single notification as read
  const handleMarkNotificationRead = async (id: string) => {
    try {
      await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: Date.now() } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  // Delete individual notification
  const handleDeleteNotification = async (id: string) => {
    try {
      await fetch(`/api/v1/notifications?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      showToast('Notification dismissed');
    } catch {
      showToast('Failed to dismiss notification');
    }
  };

  // Clear all notifications
  const handleClearAllNotifications = async () => {
    try {
      await fetch('/api/v1/notifications?clearAll=true', {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setNotifications([]);
      showToast('All notifications cleared');
    } catch {
      showToast('Failed to clear notifications');
    }
  };

  // Direct tab navigation upon clicking notification
  const handleSelectNotification = (notif: Notification) => {
    if (notif.classroomId && notif.classroomId !== selectedClassroom?.id) {
      const targetClass = classrooms.find((c) => c.id === notif.classroomId);
      if (targetClass) {
        setSelectedClassroom(targetClass);
      }
    }
    if (notif.data?.tab) {
      setActiveTab(notif.data.tab as any);
    } else {
      switch (notif.type) {
        case 'assignment_new':
        case 'assignment_deadline':
          setActiveTab('assignments');
          break;
        case 'exam_published':
        case 'session_started':
          setActiveTab('examinations');
          break;
        case 'grade_released':
        case 'feedback_added':
          setActiveTab('grades');
          break;
        case 'announcement':
          setActiveTab('stream');
          break;
        case 'enrollment':
          setActiveTab('people');
          break;
        default:
          break;
      }
    }
    setShowNotifications(false);
  };

  // Fetch Classroom Sub-Resources
  const fetchClassroomDetails = async (classroomId: string) => {
    try {
      const headers = getAuthHeaders();
      const [annRes, msgRes, asgRes, subRes, liveRes, resRes, leadRes, anaRes, memRes] = await Promise.all([
        fetch(`/api/v1/classrooms/${classroomId}/announcements`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/messages`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/assignments`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/submissions`, { headers }),
                fetch(`/api/v1/classrooms/${classroomId}/session`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/resources`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/leaderboard`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/analytics`, { headers }),
        fetch(`/api/v1/classrooms/${classroomId}/members`, { headers }),
      ]);

      const [annData, msgData, asgData, subData, liveData, resData, leadData, anaData, memData] = await Promise.all([
        annRes.json().catch(() => ({})),
        msgRes.json().catch(() => ({})),
        asgRes.json().catch(() => ({})),
        subRes.json().catch(() => ({})),
        
        liveRes.json().catch(() => ({})),
        resRes.json().catch(() => ({})),
        leadRes.json().catch(() => ({})),
        anaRes.json().catch(() => ({})),
        memRes.json().catch(() => ({})),
      ]);

      if (Array.isArray(annData.announcements)) setAnnouncements(annData.announcements);
      if (Array.isArray(msgData.messages)) setMessages(msgData.messages);
      if (Array.isArray(memData.members)) setMembers(memData.members);
      if (Array.isArray(asgData.assignments)) {
        setAssignments(asgData.assignments);
        if (!selectedAssignment && asgData.assignments.length > 0) {
          setSelectedAssignment(asgData.assignments[0]);
          setStudentCodeInput(asgData.assignments[0].startercode || '');
        }
      }
      if (Array.isArray(subData.submissions)) setSubmissions(subData.submissions);
      if (liveData.session !== undefined) setLiveSession(liveData.session);
      if (Array.isArray(resData.resources)) setResources(resData.resources);
      if (Array.isArray(leadData.leaderboard)) setLeaderboard(leadData.leaderboard);
      if (anaData.analytics) setAnalytics(anaData.analytics);
    } catch (err) {
      console.error('Error fetching classroom sub-data', err);
    }
  };

  useEffect(() => {
    if (!showNotifications) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        notificationWrapperRef.current &&
        !notificationWrapperRef.current.contains(event.target as Node)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showNotifications]);

  useEffect(() => {
    if (profileLoaded && currentUserId) {
      fetchClassrooms();
      fetchNotifications();
    }
  }, [profileLoaded, currentUserRole, currentUserId]);

  useEffect(() => {
    const pendingCode = sessionStorage.getItem('pendingJoinCode');
    if (pendingCode) {
      sessionStorage.removeItem('pendingJoinCode');
      setIsJoinClassModalOpen(true);
      setJoinCodeInput(pendingCode);
    }
    const mountTab = new URLSearchParams(window.location.search).get('tab');
    if (
      mountTab &&
      ['stream', 'people', 'assignments', 'examinations', 'teams', 'grades', 'resources', 'leaderboard', 'analytics', 'settings'].includes(mountTab)
    ) {
      setActiveTab(mountTab as any);
    }
  }, []);

  // Classroom Deep Link Handler (classroomId, examId, assignmentId, launchToken, sebToken)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const qClassroomId = params.get('classroomId') || params.get('roomId');
    const qExamId = params.get('examId');
    const qAssignmentId = params.get('assignmentId') || params.get('asgId');
    const qToken = params.get('launchToken') || params.get('sebToken') || params.get('token');

    if (qToken) {
      setDeepLinkLaunchToken(qToken);
    }

    if (qAssignmentId) {
      const targetRoom = qClassroomId || selectedClassroom?.id || 'CLS_DEFAULT';
      const tokenQuery = qToken ? `?sebToken=${encodeURIComponent(qToken)}` : '';
      router.push(`/classroom/${targetRoom}/assignments/${qAssignmentId}/solve${tokenQuery}`);
      return;
    }

    if (qClassroomId && classrooms.length > 0 && (!selectedClassroom || selectedClassroom.id.toUpperCase() !== qClassroomId.toUpperCase())) {
      const foundByParam = classrooms.find(
        (c) => c.id === qClassroomId || c.id.toUpperCase() === qClassroomId.toUpperCase()
      );
      if (foundByParam && !selectedClassroom) {
        setSelectedClassroom(foundByParam);
      }
    }

    if (qExamId) {
      setDeepLinkExamId(qExamId);
      setActiveTab('examinations');
      if (qClassroomId) {
        const found = classrooms.find(
          (c) => c.id === qClassroomId || c.id.toUpperCase() === qClassroomId.toUpperCase()
        );
        if (found) {
          setSelectedClassroom(found);
        } else if (!selectedClassroom) {
          setSelectedClassroom({
            id: qClassroomId,
            name: 'Classroom Assessment',
            coursecode: qClassroomId,
            section: 'Sec 1',
            teacherId: '',
            teacherName: '',
            subject: 'Assessment',
            academicYear: '2026',
            description: '',
            joincode: '',
            joinEnabled: true,
            status: 'active',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            settings: {} as any,
          });
        }
      }
    }
  }, [classrooms, router, selectedClassroom]);

  useEffect(() => {
    if (selectedClassroom) {
      fetchClassroomDetails(selectedClassroom.id);
      // Initialize settings form
      setSettingsForm({
        name: selectedClassroom.name || '',
        coursecode: selectedClassroom.coursecode || '',
        section: selectedClassroom.section || '',
        subject: selectedClassroom.subject || '',
        academicYear: selectedClassroom.academicYear || '2025-2026',
        description: selectedClassroom.description || '',
        joinEnabled: selectedClassroom.joinEnabled ?? true,
        allowStudentPosting: (selectedClassroom.settings as any)?.allowStudentPosting ?? true,
        allowStudentMessaging: (selectedClassroom.settings as any)?.allowStudentMessaging ?? true,
        presenceVisibility: (selectedClassroom.settings as any)?.presenceVisibility ?? true,
        memberVisibility: (selectedClassroom.settings as any)?.memberVisibility ?? true,
        defaultAIPolicy: ((selectedClassroom.settings as any)?.defaultAIPolicy || 'hints_only') as 'full' | 'hints_only' | 'explain_only' | 'disabled',
      });
    }
  }, [selectedClassroom?.id, currentUserRole, currentUserId]);

  // Authoritative WebSocket Realtime Client Listener
  useEffect(() => {
    if (!selectedClassroom || !currentUserId) return;

    if (realtimeClientRef.current) {
      realtimeClientRef.current.disconnect();
      realtimeClientRef.current = null;
    }

    const client = new ClassroomRealtimeClient({
      classroomId: selectedClassroom.id,
      userId: currentUserId,
      userName: currentUserName,
      role: currentUserRole,
      onStateChange: (state) => {
        setConnectionState(state);
      },
      onEvent: (event: ClassroomRealtimeEvent) => {
        const payload = event.payload || {};

        switch (event.type) {
          
          case 'session.started': {
            if (payload.session) {
              setLiveSession(payload.session);
              setToastMessage(`Teacher started a live session!`);
            }
            break;
          }
          case 'session.ended': {
            setLiveSession(null);
            setToastMessage(`Live session ended.`);
            break;
          }
          case 'message.created': {
            if (payload.message) {
              const msg = payload.message;
              setMessages((prev) => {
                if (prev.some((m) => m.id === msg.id)) return prev;
                return [...prev, msg];
              });
              
              // Show notification for incoming messages if not in active view
              if (msg.senderId !== currentUserId) {
                if (currentUserRole === 'teacher' && (msg.recipientType === 'teacher' || msg.recipientType === 'direct')) {
                  if (activeChatUserIdRef.current !== msg.senderId) {
                    setToastMessage(`New message from ${msg.senderName || 'Student'}`);
                  }
                } else if (currentUserRole !== 'teacher' && msg.recipientType === 'direct') {
                  setToastMessage(`New message from ${msg.senderName || 'Instructor'}`);
                }
              }
            }
            break;
          }

          case 'announcement.created': {
            if (payload.announcement) {
              setAnnouncements((prev) => [
                payload.announcement,
                ...prev.filter((a) => a.id !== payload.announcement.id),
              ]);
              showToast(`New Announcement: ${payload.announcement.title}`);
            }
            break;
          }

          case 'announcement.updated': {
            if (payload.announcement) {
              setAnnouncements((prev) =>
                prev.map((a) => (a.id === payload.announcement.id ? payload.announcement : a))
              );
              showToast(`Announcement updated: ${payload.announcement.title}`);
            }
            break;
          }

          case 'announcement.deleted': {
            if (payload.announcementId) {
              setAnnouncements((prev) => prev.filter((a) => a.id !== payload.announcementId));
              showToast('Announcement deleted');
            }
            break;
          }

          case 'assignment.created':
          case 'assignment.updated': {
            if (payload.assignment) {
              setAssignments((prev) => [
                payload.assignment,
                ...prev.filter((a) => a.id !== payload.assignment.id),
              ]);
              if (event.type === 'assignment.created') {
                showToast(`New Assignment: ${payload.assignment.title}`);
              } else {
                showToast(`Assignment Updated: ${payload.assignment.title}`);
              }
            }
            break;
          }

          case 'submission.completed': {
            if (payload.submission) {
              setSubmissions((prev) => {
                const sub = payload.submission;
                const idx = prev.findIndex((s) => s.id === sub.id);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = { ...next[idx], ...sub };
                  return next;
                }
                return [sub, ...prev];
              });
              showToast(`Student submission received from ${payload.submission.studentName}`);
            }
            break;
          }

          case 'grade.created':
          case 'grade.updated': {
            const { submissionId, finalScore } = payload;
            if (submissionId) {
              setSubmissions((prev) =>
                prev.map((s) =>
                  s.id === submissionId
                    ? {
                        ...s,
                        score: finalScore !== undefined ? finalScore : s.score,
                        grade: {
                          ...(s.grade || ({} as any)),
                          finalScore: finalScore !== undefined ? finalScore : s.score,
                        },
                      }
                    : s
                )
              );
              showToast(`Grade updated and released`);
            }
            break;
          }

          case 'student.joined': {
            const { userId, userName, role } = payload;
            if (userId) {
              setMembers((prev) => {
                if (prev.some((m) => m.userId === userId)) {
                  return prev.map((m) => (m.userId === userId ? { ...m, isOnline: true } : m));
                }
                return [
                  ...prev,
                  {
                    id: `mem_${selectedClassroom.id}_${userId}`,
                    classroomId: selectedClassroom.id,
                    userId,
                    userName: userName || 'Student',
                    userEmail: '',
                    role: role || 'student',
                    status: 'active',
                    isOnline: true,
                    joinedAt: Date.now(),
                    lastActiveAt: Date.now(),
                  },
                ];
              });
              showToast(`${userName || 'A new student'} joined the class`);
              fetchNotifications();
            }
            break;
          }

          case 'student.removed': {
            const { userId, userName } = payload;
            if (userId === currentUserId) {
              showToast('You were removed from this classroom by the instructor.');
              fetchClassrooms();
              setSelectedClassroom(null);
            } else {
              setMembers((prev) => prev.filter((m) => m.userId !== userId));
              showToast(`${userName || 'Student'} was removed from the classroom.`);
            }
            break;
          }

          case 'student.presence.updated': {
            const { userId, isOnline } = payload;
            if (userId) {
              setMembers((prev) =>
                prev.map((m) => (m.userId === userId ? { ...m, isOnline: Boolean(isOnline) } : m))
              );
            }
            break;
          }

          case 'student.left': {
            const leftUserId = payload.userId || event.actorId;
            if (leftUserId && leftUserId !== currentUserId) {
              setMembers((prev) =>
                prev.map((m) => (m.userId === leftUserId ? { ...m, isOnline: false } : m))
              );
            }
            break;
          }

          case 'classroom.updated': {
            if (payload.classroom) {
              setClassrooms((prev) =>
                prev.map((c) => (c.id === payload.classroom.id ? payload.classroom : c))
              );
              if (selectedClassroom.id === payload.classroom.id) {
                setSelectedClassroom(payload.classroom);
              }
            }
            break;
          }

          case 'classroom.archived': {
            if (payload.classroomId === selectedClassroom.id) {
              setSelectedClassroom((prev) => prev ? { ...prev, status: 'archived', joinEnabled: false } : null);
              showToast('This classroom has been archived by the instructor.');
            }
            break;
          }

          case 'classroom.deleted': {
            if (payload.classroomId) {
              setClassrooms((prev) => prev.filter(c => c.id !== payload.classroomId));
              if (payload.classroomId === selectedClassroom.id) {
                setSelectedClassroom(null);
                showToast('This classroom has been permanently deleted by the instructor.');
              }
            }
            break;
          }

          case 'classroom.code_regenerated': {
            if (payload.classroomId === selectedClassroom.id && payload.joincode) {
              setSelectedClassroom((prev) => prev ? { ...prev, joincode: payload.joincode } : null);
              showToast(`New Class Join Code: ${payload.joincode}`);
            }
            break;
          }

          default:
            break;
        }
      },
    });

    realtimeClientRef.current = client;

    return () => {
      client.disconnect();
      realtimeClientRef.current = null;
    };
  }, [selectedClassroom?.id, currentUserId, currentUserRole]);

  // Fallback message polling only while WebSocket is not CONNECTED
  useEffect(() => {
    if (!selectedClassroom?.id || !currentUserId || connectionState === 'CONNECTED') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/messages`, {
          headers: getAuthHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data.messages)) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const incoming = data.messages.filter((m: ClassroomMessage) => !existingIds.has(m.id));
            if (incoming.length === 0) return prev;
            return [...prev, ...incoming].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
          });
        }
      } catch {}
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedClassroom?.id, currentUserId, connectionState]);

  // Handler: Post Announcement
  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !newAnnTitle || !newAnnContent) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/announcements`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: newAnnTitle,
          content: newAnnContent,
          pinned: newAnnPinned,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewAnnTitle('');
        setNewAnnContent('');
        setNewAnnPinned(false);
        showToast('Announcement posted successfully');
      } else {
        showToast(data.error || 'Failed to post announcement');
      }
    } catch (err) {
      showToast('Failed to post announcement');
    }
  };

  // Handler: Edit Announcement
  const handleSaveEditAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !editingAnnouncement) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/announcements/${editingAnnouncement.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: editAnnTitle,
          content: editAnnContent,
          pinned: editAnnPinned,
        }),
      });
      const data = await res.json();
      if (res.ok && data.announcement) {
        setAnnouncements((prev) => prev.map((a) => a.id === data.announcement.id ? data.announcement : a));
        setEditingAnnouncement(null);
        showToast('Announcement updated');
      } else {
        showToast(data.error || 'Failed to update announcement');
      }
    } catch {
      showToast('Error updating announcement');
    }
  };

  // Handler: Toggle Pin Announcement
  const handleTogglePin = async (ann: Announcement) => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/announcements/${ann.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ pinned: !ann.pinned }),
      });
      const data = await res.json();
      if (res.ok && data.announcement) {
        setAnnouncements((prev) => prev.map((a) => a.id === data.announcement.id ? data.announcement : a));
        showToast(data.announcement.pinned ? 'Announcement pinned to top' : 'Announcement unpinned');
      }
    } catch {
      showToast('Failed to toggle pin');
    }
  };

  // Handler: Delete Resource
  const handleDeleteResource = async (resourceId: string) => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/resources/${resourceId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setResources((prev) => prev.filter((r) => r.id !== resourceId));
        showToast('Resource deleted');
      } else {
        showToast('Failed to delete resource');
      }
    } catch {
      showToast('Error deleting resource');
    }
  };

  // Handler: Delete Announcement
  const handleDeleteAnnouncement = async () => {
    if (!selectedClassroom || !annToDelete) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/announcements/${annToDelete.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== annToDelete.id));
        setAnnToDelete(null);
        showToast('Announcement deleted');
      } else {
        showToast('Failed to delete announcement');
      }
    } catch {
      showToast('Error deleting announcement');
    }
  };

  // Handler: Post Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !newChatText.trim()) return;
    const text = newChatText.trim();
    setNewChatText('');

    let targetRecipientType: 'class' | 'teacher' | 'direct' | 'announcement' = currentUserRole === 'teacher' ? 'class' : 'teacher';
    let targetRecipientId: string | undefined = undefined;

    if (currentUserRole === 'teacher' && activeChatUserId && activeChatUserId !== 'class') {
      targetRecipientType = 'direct';
      targetRecipientId = activeChatUserId;
    }

    const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // Optimistically add message to local state so sender sees it immediately
    const optimisticMsg: ClassroomMessage = {
      id: msgId,
      classroomId: selectedClassroom.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderRole: currentUserRole === 'teacher' ? 'teacher' : 'student',
      recipientType: targetRecipientType,
      recipientId: targetRecipientId,
      content: text,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    // Persist to D1 and broadcast live via Durable Object / RealtimeCoordinator
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/messages`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id: msgId,
          content: text,
          recipientType: targetRecipientType,
          recipientId: targetRecipientId,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        showToast(errData.error || 'Failed to send message');
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      showToast('Failed to send message');
    }
  };

  const handlePostAnnComment = async (e: React.FormEvent, annId: string) => {
    e.preventDefault();
    if (!selectedClassroom || !annCommentInputs[annId]?.trim()) return;
    const text = annCommentInputs[annId].trim();
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    setAnnCommentInputs((prev) => ({ ...prev, [annId]: '' }));
    const optimisticComment: ClassroomMessage = {
      id: msgId,
      classroomId: selectedClassroom.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderRole: currentUserRole === 'teacher' ? 'teacher' : 'student',
      recipientType: 'announcement',
      recipientId: annId,
      content: text,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setMessages((prev) => [...prev, optimisticComment]);

    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/messages`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id: msgId, content: text, recipientType: 'announcement', recipientId: annId }),
      });
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        showToast('Failed to post comment');
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      showToast('Failed to post comment');
    }
  };

  // Handler: Create Classroom
  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createClassForm.name) return;
    try {
      const res = await fetch('/api/v1/classrooms', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(createClassForm),
      });
      const data = await res.json();
      if (data.classroom) {
        setIsCreateClassModalOpen(false);
        showToast(`Created ${data.classroom.name}`);
        setCreateClassForm({ name: '', subject: 'Computer Science', coursecode: 'CS-301', section: 'Sec 01', description: '' });
        await fetchClassrooms();
        setSelectedClassroom(data.classroom);
      }
    } catch (err) {
      showToast('Failed to create classroom');
    }
  };

  // Handler: Join Classroom
  const handleJoinClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joincodeInput.trim()) return;
    try {
      const res = await fetch('/api/v1/classrooms/join', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ joinCode: joincodeInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.classroom) {
        setIsJoinClassModalOpen(false);
        setJoinCodeInput('');
        showToast(`Enrolled in ${data.classroom.name}`);
        await fetchClassrooms();
        setSelectedClassroom(data.classroom);
      } else {
        showToast(data.error || 'Failed to join with code');
      }
    } catch (err) {
      showToast('Error joining classroom');
    }
  };

  // Handler: Regenerate Join Code
  const handleRegenerateCode = async () => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/code`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.joinCode) {
        setSelectedClassroom((prev) => prev ? { ...prev, joincode: data.joinCode } : null);
        setClassrooms((prev) => prev.map((c) => c.id === selectedClassroom.id ? { ...c, joincode: data.joinCode } : c));
        showToast(`Generated new join code: ${data.joinCode}`);
      } else {
        showToast(data.error || 'Failed to regenerate code');
      }
    } catch {
      showToast('Error regenerating join code');
    }
  };


  const handleSuspendMember = async (member: any, action: 'suspend' | 'restore') => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/members/${member.userId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data.success) {
        setMembers((prev) =>
          prev.map((m) => (m.userId === member.userId ? { ...m, status: data.member?.status || (action === 'suspend' ? 'suspended' : 'active') } : m))
        );
        showToast(`${member.userName} has been ${action === 'suspend' ? 'suspended' : 'restored'}`);
      } else {
        showToast(data.error || 'Failed to update student');
      }
    } catch (err) {
      showToast('Error communicating with server');
    }
  };

  // Handler: Export Analytics CSV
  const handleExportAnalyticsCSV = () => {
    if (!selectedClassroom) return;
    const headers = ['Student Name', 'Accuracy Percent', 'Total Points', 'Rank'];
    const rows = leaderboard.map((l) => [
      '"' + (l.studentName || 'Student').replace(/"/g, '""') + '"',
      l.accuracy ?? 0,
      l.points ?? 0,
      l.rank ?? 0,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `analytics_${selectedClassroom.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerateClassSummary = async () => {
    if (!selectedClassroom || isLoadingClassSummary) return;
    setIsLoadingClassSummary(true);
    try {
      const apiKey = getClientGeminiKey();
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/ai/insights`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          scope: 'class_summary',
          apiKey: apiKey || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.headline && Array.isArray(data.bullets)) {
        setClassSummary({ headline: data.headline, bullets: data.bullets });
      } else {
        showToast(data.error || 'Could not generate class summary');
      }
    } catch {
      showToast('Failed to generate class summary');
    } finally {
      setIsLoadingClassSummary(false);
    }
  };

  // Handler: Remove Member
  const handleRemoveMember = async () => {
    if (!selectedClassroom || !memberToRemove) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/members/${memberToRemove.userId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        setMembers((prev) => prev.filter((m) => m.userId !== memberToRemove.userId));
        showToast(`Removed ${memberToRemove.userName} from classroom`);
        setMemberToRemove(null);
      } else {
        showToast(data.error || 'Failed to remove student');
      }
    } catch {
      showToast('Error removing student');
    }
  };

  // Handler: Save Classroom Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom) return;
    try {
      setIsSavingSettings(true);
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: settingsForm.name,
          coursecode: settingsForm.coursecode,
          section: settingsForm.section,
          subject: settingsForm.subject,
          academicYear: settingsForm.academicYear,
          description: settingsForm.description,
          joinEnabled: settingsForm.joinEnabled,
          settings: {
            allowStudentPosting: settingsForm.allowStudentPosting,
            allowStudentMessaging: settingsForm.allowStudentMessaging,
            presenceVisibility: settingsForm.presenceVisibility,
            memberVisibility: settingsForm.memberVisibility,
            defaultAIPolicy: settingsForm.defaultAIPolicy,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.classroom) {
        setSelectedClassroom(data.classroom);
        setClassrooms((prev) => prev.map((c) => c.id === data.classroom.id ? data.classroom : c));
        showToast('Classroom settings updated and broadcasted');
      } else {
        showToast(data.error || 'Failed to save settings');
      }
    } catch {
      showToast('Error saving settings');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Handler: Archive Classroom
  // Handler: Archive Classroom
  const handleArchiveClassroom = async () => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        setIsConfirmArchiveOpen(false);
        setSelectedClassroom((prev) => prev ? { ...prev, status: 'archived', joinEnabled: false } : null);
        setClassrooms((prev) => prev.map((c) => c.id === selectedClassroom.id ? { ...c, status: 'archived', joinEnabled: false } : c));
        showToast('Classroom archived. Academic records preserved in read-only mode.');
      } else {
        showToast(data.error || 'Failed to archive classroom');
      }
    } catch {
      showToast('Error archiving classroom');
    }
  };

  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  // Handler: Delete Classroom (Permanent)
  const handleDeleteClassroom = async () => {
    if (!selectedClassroom) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}?permanent=true`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        setIsConfirmDeleteOpen(false);
        setClassrooms((prev) => prev.filter((c) => c.id !== selectedClassroom.id));
        setSelectedClassroom(null);
        showToast('Classroom permanently deleted.');
      } else {
        showToast(data.error || 'Failed to delete classroom');
      }
    } catch {
      showToast('Error deleting classroom');
    }
  };

  // Handler: Create Assignment
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !createAsgForm.title) return;
    try {
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/assignments`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: createAsgForm.title,
          description: createAsgForm.description,
          instructions: createAsgForm.instructions,
          language: createAsgForm.language,
          startercode: createAsgForm.startercode,
          difficulty: createAsgForm.difficulty,
          maxMarks: createAsgForm.maxMarks,
          aiPolicy: createAsgForm.aiPolicy,
          testCases: [
            {
              input: createAsgForm.testInput1,
              expectedOutput: createAsgForm.testOutput1,
              visibility: 'public',
              weight: 50,
            },
            {
              input: createAsgForm.testInput2,
              expectedOutput: createAsgForm.testOutput2,
              visibility: 'hidden',
              weight: 50,
            },
          ],
        }),
      });
      if (res.ok) {
        setIsCreateAsgModalOpen(false);
        showToast('Assignment published to class');
        fetchClassroomDetails(selectedClassroom.id);
      }
    } catch (err) {
      showToast('Failed to create assignment');
    }
  };

  // Handler: Submit Solution to AutoGrader
  const handleSubmitSolution = async () => {
    if (!selectedClassroom || !selectedAssignment) return;
    try {
      setIsSubmittingCode(true);
      const res = await fetch(`/api/v1/classrooms/${selectedClassroom.id}/assignments/${selectedAssignment.id}/submit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          code: studentCodeInput,
          language: selectedAssignment.language,
        }),
      });
      const data = await res.json();
      if (res.ok && data.submission) {
        setLastSubmissionResult(data);
        showToast(`AutoGrader Completed: ${data.submission.score}/${data.submission.maxScore} pts`);
        fetchClassroomDetails(selectedClassroom.id);
      } else {
        showToast(data.error || 'Submission failed');
      }
    } catch (err) {
      showToast('Submission execution error');
    } finally {
      setIsSubmittingCode(false);
    }
  };

  // Copy helpers
  const handleCopyJoinCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    showToast(`Copied code: ${code}`);
  };

  const handleCopyInviteLink = () => {
    if (!selectedClassroom) return;
    const url = typeof window !== 'undefined' ? `${window.location.origin}/classroom?join=${selectedClassroom.joincode}` : '';
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    showToast('Copied classroom invite link to clipboard');
  };

  // Sorted Announcements (Pinned first, then newest)
  const sortedAnnouncements = useMemo(() => {
    return [...announcements].sort((a, b) => {
      if (a.pinned === b.pinned) {
        return b.createdAt - a.createdAt;
      }
      return a.pinned ? -1 : 1;
    });
  }, [announcements]);

  // Filtered members list
  const filteredMembers = useMemo(() => {
    let list = members;
    if (searchMemberQuery.trim()) {
      const q = searchMemberQuery.toLowerCase();
      list = list.filter(
        (m) => m.userName.toLowerCase().includes(q) || m.userEmail.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)
      );
    }
    
    // Deduplicate by email (or userId as fallback) to ensure the same student doesn't appear multiple times
    const unique = new Map<string, typeof list[0]>();
    for (const m of list) {
      const key = m.userEmail || m.userId;
      if (!unique.has(key)) {
        unique.set(key, m);
      } else {
        // If the existing entry is offline and this one is online, prefer the online one
        if (!unique.get(key)?.isOnline && m.isOnline) {
          unique.set(key, m);
        }
      }
    }
    return Array.from(unique.values());
  }, [members, searchMemberQuery]);

  const unreadNotifCount = useMemo(() => {
    return (notifications || []).filter((n) => !n?.readAt).length;
  }, [notifications]);

  // Solved Count for Student Progress
  const solvedCount = useMemo(() => {
    return (assignments || []).filter((asg) => {
      const mySub = (submissions || []).find((s) => s.assignmentId === asg.id && s.studentId === currentUserId);
      return mySub && (mySub.score >= 70 || mySub.status === 'completed');
    }).length;
  }, [assignments, submissions, currentUserId]);

  // Filtered Assignments for LeetCode-style Problem Catalog
  const filteredAssignments = useMemo(() => {
    return assignments.filter((asg) => {
      if (asgSearchQuery.trim()) {
        const q = asgSearchQuery.toLowerCase();
        const matchTitle = asg.title.toLowerCase().includes(q);
        const matchLang = asg.language.toLowerCase().includes(q);
        const matchDesc = (asg.description || '').toLowerCase().includes(q);
        if (!matchTitle && !matchLang && !matchDesc) return false;
      }
      if (asgDifficultyFilter !== 'all') {
        if (asg.difficulty?.toLowerCase() !== asgDifficultyFilter) return false;
      }
      if (asgStatusFilter !== 'all') {
        const mySub = submissions.find((s) => s.assignmentId === asg.id && s.studentId === currentUserId);
        const isSolved = mySub && (mySub.score >= 70 || mySub.status === 'completed');
        if (asgStatusFilter === 'solved' && !isSolved) return false;
        if (asgStatusFilter === 'unsolved' && isSolved) return false;
      }
      return true;
    });
  }, [assignments, asgSearchQuery, asgDifficultyFilter, asgStatusFilter, submissions, currentUserId]);


  const handleLiveSessionClick = async () => {
    if (!selectedClassroom) return;
    try {
      await requestBrowserFullscreen();
    } catch {}
    router.push(`/classroom/${selectedClassroom.id}`);
  };

  const isArchived = selectedClassroom?.status === 'archived';

  if (!profileLoaded) {
    return (
      <div className="h-screen w-screen bg-[#000000] bg-monochrome-dotted text-[#FFFFFF] flex flex-col items-center justify-center font-sans select-none overflow-hidden relative">
        <div className="flex flex-col items-center gap-4 z-10">
          <CortexLogo size="lg" />
          <div className="flex items-center gap-2 text-sm text-neutral-400">
            <RefreshCw className="w-4 h-4 animate-spin text-[#FF9100]" />
            <span>Connecting to Cortex Classroom...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-screen w-screen bg-[#090A0C] text-zinc-100 flex flex-col font-sans select-none overflow-hidden relative ${isImmersive ? 'cortex-classroom-immersive-container' : ''}`}>
      <div className="relative z-10 flex flex-col h-full w-full min-h-0 min-w-0 overflow-hidden">

      {/* Create Resource Modal */}
      {isCreateResourceModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-semibold text-white mb-1">Add Resource</h2>
            <p className="text-zinc-400 text-xs mb-5">Share a link, PDF, repository, or reference guide with your class.</p>
            
            <form onSubmit={handleCreateResource} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Resource Name</label>
                <input
                  type="text"
                  required
                  value={newResourceForm.name}
                  onChange={e => setNewResourceForm({...newResourceForm, name: e.target.value})}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  placeholder="e.g. Chapter 1 Slides"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Type</label>
                  <select
                    value={newResourceForm.type}
                    onChange={e => setNewResourceForm({...newResourceForm, type: e.target.value as any})}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  >
                    <option value="pdf">PDF</option>
                    <option value="link">Link</option>
                    <option value="code">Code Repo</option>
                    <option value="notes">Notes</option>
                    <option value="dataset">Dataset</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">URL / Link</label>
                  <input
                    type="url"
                    required
                    value={newResourceForm.url}
                    onChange={e => setNewResourceForm({...newResourceForm, url: e.target.value})}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                    placeholder="https://..."
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={newResourceForm.description}
                  onChange={e => setNewResourceForm({...newResourceForm, description: e.target.value})}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-[#FF9100]/60 transition-colors resize-none"
                />
              </div>

              <div className="flex justify-end space-x-2.5 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsCreateResourceModalOpen(false)}
                  className="px-4 py-2 rounded-lg font-medium text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg font-semibold text-xs bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] transition"
                >
                  Add Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Immersive Classroom Header */}
      <header className="h-12 sm:h-14 bg-[#0b0c0e] border-b border-white/[0.07] flex items-center justify-between px-3 sm:px-5 shrink-0 relative z-20">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {/* Exit Classroom / Return to IDE */}
          <button
            data-testid="exit-to-ide-btn"
            onClick={handleExitToIDE}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors shrink-0"
            title="Return to Cortex IDE (Exit Classroom)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit to IDE</span>
          </button>

          <div className="h-4 w-px bg-white/[0.08] hidden sm:block shrink-0" />

          {/* Logo & Classroom Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/ide" onClick={handleExitToIDE} className="flex items-center shrink-0" title="Cortex — Code Beyond Limits">
              <CortexLogo variant="header" size="sm" />
            </Link>
            <span className="text-zinc-600 text-xs shrink-0">/</span>
            <span className="text-xs font-medium text-zinc-400 shrink-0">
              Classroom
            </span>
            {selectedClassroom && (
              <>
                <span className="text-zinc-600 text-xs hidden sm:inline shrink-0">/</span>
                <span
                  className="text-xs font-medium text-zinc-100 truncate max-w-[160px] sm:max-w-[240px] md:max-w-sm hidden sm:inline"
                  title={selectedClassroom.name}
                >
                  {selectedClassroom.name}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Fullscreen Toggle, User Role, Notifications, Profile */}
        <div className="flex items-center space-x-2 shrink-0">
          {/* Sidebar Toggle (Collapse / Expand Classroom List) */}
          <button
            data-testid="classroom-sidebar-toggle"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className={`h-8 w-8 flex items-center justify-center rounded-lg border transition-colors ${
              !isSidebarOpen
                ? 'bg-white/[0.08] border-white/[0.12] text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
            }`}
            title={isSidebarOpen ? 'Collapse Classroom Sidebar' : 'Expand Classroom Sidebar'}
            aria-label={isSidebarOpen ? 'Collapse Classroom Sidebar' : 'Expand Classroom Sidebar'}
          >
            {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
          </button>

          {/* Prominent Return to Fullscreen Button (Shown only when not in native fullscreen) */}
          {(!isFullscreen || needsRecovery) && (
            <button
              data-testid="return-to-fullscreen-btn"
              onClick={retryFullscreen}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-[#FF9100] hover:bg-[#FF9100]/90 text-black transition-colors"
              title="Return to Fullscreen"
              aria-label="Return to Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Return to Fullscreen</span>
            </button>
          )}

          {/* User Persona & Role */}
          <div className="flex items-center gap-2 pl-2.5 border-l border-white/[0.08]">
            <span className="text-xs font-medium text-zinc-200 hidden md:inline truncate max-w-[120px]">{currentUserName}</span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium capitalize text-zinc-400 bg-white/[0.04] border border-white/[0.08]">
              {currentUserRole}
            </span>
          </div>

          {/* Notifications */}
          <div ref={notificationWrapperRef} className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications((p) => !p)}
              className={`h-8 w-8 flex items-center justify-center rounded-lg border transition-colors relative ${
                showNotifications
                  ? 'bg-white/[0.08] border-white/[0.12] text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
              }`}
              title={unreadNotifCount > 0 ? `Notifications (${unreadNotifCount} unread)` : 'Notifications'}
              aria-label={unreadNotifCount > 0 ? `Notifications (${unreadNotifCount} unread)` : 'Notifications'}
              aria-expanded={showNotifications}
              aria-haspopup="dialog"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#FF9100] ring-2 ring-[#0b0c0e]" />
              )}
            </button>

            <NotificationCenter
              isOpen={showNotifications}
              onClose={() => setShowNotifications(false)}
              notifications={notifications}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onMarkRead={handleMarkNotificationRead}
              onDeleteNotification={handleDeleteNotification}
              onClearAll={handleClearAllNotifications}
              onSelectNotification={handleSelectNotification}
            />
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={async () => {
              await fetch('/api/v1/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
            title="Log out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      {/* Fullscreen Recovery Notification Banner */}
      {needsRecovery && !isExiting && (
        <div
          data-testid="fullscreen-recovery-banner"
          className="bg-[#121317] border-b border-white/[0.08] px-3 sm:px-5 py-2 flex items-center justify-between z-30 shrink-0 text-xs"
        >
          <div className="flex items-center space-x-2.5 text-zinc-300">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF9100] shrink-0" />
            <span>
              Classroom works best in fullscreen mode.
            </span>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <button
              data-testid="banner-return-fullscreen-btn"
              onClick={retryFullscreen}
              className="px-2.5 py-1 rounded-md bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold text-xs transition flex items-center space-x-1"
              title="Return to Fullscreen"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Return to Fullscreen</span>
            </button>
            <button
              data-testid="dismiss-recovery-btn"
              onClick={dismissRecovery}
              className="text-zinc-400 hover:text-white px-2 py-1 text-xs transition"
              title="Dismiss notice"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden min-h-0 min-w-0">
        {/* Left Sidebar */}
        {isSidebarOpen && (
        <aside className="w-64 bg-[#0C0D10] border-r border-white/[0.08] flex flex-col shrink-0 overflow-hidden">
          <div className="p-3.5 border-b border-white/[0.08] flex flex-col gap-2">
            {(currentUserRole === 'teacher' || currentUserRole === 'admin') && (
              <button
                onClick={() => setIsCreateClassModalOpen(true)}
                className="w-full py-2 px-3 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Classroom</span>
              </button>
            )}
            <button
              onClick={() => setIsJoinClassModalOpen(true)}
              className="w-full py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-200 hover:text-white text-xs font-medium transition flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-zinc-400" />
              <span>Join Classroom</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {classrooms.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedClassroom(c)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition flex flex-col border ${
                  selectedClassroom?.id === c.id
                    ? 'bg-white/[0.07] border-white/[0.1] text-white font-medium'
                    : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                <span className="truncate">{c.name}</span>
                <span className="text-[11px] text-zinc-500 truncate mt-0.5">{c.subject}</span>
              </button>
            ))}
          </div>
        </aside>
        )}


        {/* Main Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-transparent relative">
          {selectedClassroom ? (
            <main className="flex-1 flex flex-col min-w-0 min-h-0">

              {/* Top Navigation Bar */}
              <ClassroomNav
                tabs={classroomTabs}
                activeTab={activeTab}
                onTabChange={(tabId) => setActiveTab(tabId as typeof activeTab)}
                onLiveClassClick={async () => {
                  try {
                    await requestBrowserFullscreen();
                  } catch {}
                  router.push(`/classroom/${selectedClassroom?.id}/live/session_main`);
                }}
              />

            {/* TAB 1: Stream & Announcements Feed */}
            {activeTab === 'stream' && (
              <div className="flex-1 flex overflow-hidden relative">
                {/* Left Column: Announcements Feed */}
                <div className="flex-1 min-w-0 flex flex-col space-y-4 overflow-y-auto p-4 sm:p-6">
                  {/* Create Announcement Box */}
                  {!isArchived && currentUserRole === 'teacher' && (
                    <div className="bg-[#101114] border border-white/[0.08] rounded-xl p-5 space-y-3 min-w-0">
                      <span className="text-[13px] font-medium text-zinc-200 flex items-center space-x-2">
                        <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Post Class Announcement</span>
                      </span>
                      <form onSubmit={handlePostAnnouncement} className="space-y-3">
                        <input
                          type="text"
                          placeholder="Announcement title..."
                          value={newAnnTitle}
                          onChange={(e) => setNewAnnTitle(e.target.value)}
                          className="w-full min-w-0 bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2 text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                        />
                        <textarea
                          rows={3}
                          placeholder="Share course updates, lecture notes, test case hints, or lab reminders..."
                          value={newAnnContent}
                          onChange={(e) => setNewAnnContent(e.target.value)}
                          className="w-full min-w-0 bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3.5 py-2 text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/60 transition-colors resize-none"
                        />
                        <div className="flex items-center justify-between">
                          {currentUserRole === 'teacher' ? (
                            <label className="flex items-center space-x-2 text-xs text-zinc-400 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={newAnnPinned}
                                onChange={(e) => setNewAnnPinned(e.target.checked)}
                                className="w-3.5 h-3.5 rounded bg-[#0B0C0E] border-white/[0.2] text-[#FF9100] focus:ring-0"
                              />
                              <span>Pin to top of stream</span>
                            </label>
                          ) : <div />}
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-medium text-xs transition"
                          >
                            Post Update
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Announcements List */}
                  <div className="space-y-3 min-w-0">
                    {(sortedAnnouncements?.length ?? 0) === 0 ? (
                      <div className="text-center text-[13px] text-zinc-400 py-14 bg-[#101114] border border-white/[0.08] rounded-xl p-9">
                        No announcements posted yet.
                      </div>
                    ) : (
                      sortedAnnouncements.map((ann) => (
                        <div
                          key={ann.id}
                          className={`p-5 rounded-xl border transition space-y-3 min-w-0 ${
                            ann.pinned
                              ? 'bg-[#121317] border-[#FF9100]/25'
                              : 'bg-[#101114] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center space-x-2 min-w-0">
                              {ann.pinned && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FF9100]/10 text-[#FF9100] shrink-0">
                                  <Pin className="w-3 h-3" />
                                  <span>Pinned</span>
                                </span>
                              )}
                              <h4 className="text-[15px] sm:text-base font-semibold text-white truncate">{ann.title}</h4>
                            </div>

                            {/* Actions for Instructor */}
                            <div className="flex items-center space-x-2 shrink-0">
                              <span className="text-xs text-zinc-500">
                                {new Date(ann.createdAt).toLocaleDateString()}
                              </span>
                              {currentUserRole === 'teacher' && !isArchived && (
                                <div className="flex items-center space-x-1 pl-2 border-l border-white/[0.08]">
                                  <button
                                    onClick={() => handleTogglePin(ann)}
                                    className={`p-1 rounded hover:bg-white/[0.06] text-xs transition ${ann.pinned ? 'text-[#FF9100]' : 'text-zinc-400 hover:text-white'}`}
                                    title={ann.pinned ? 'Unpin' : 'Pin to top'}
                                  >
                                    <Pin className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingAnnouncement(ann);
                                      setEditAnnTitle(ann.title);
                                      setEditAnnContent(ann.content);
                                      setEditAnnPinned(ann.pinned);
                                    }}
                                    className="p-1 rounded hover:bg-white/[0.06] text-zinc-400 hover:text-white transition"
                                    title="Edit announcement"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setAnnToDelete(ann)}
                                    className="p-1 rounded hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 transition"
                                    title="Delete announcement"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <p className="text-[13px] sm:text-sm text-zinc-300 leading-relaxed whitespace-pre-line break-words">
                            {ann.content}
                          </p>
                          <div className="text-[11px] text-zinc-500 pt-2.5 border-t border-white/[0.06] flex items-center justify-between">
                            <span>Posted by {ann.authorName} ({ann.authorRole})</span>
                          </div>

                          {/* Comments Section */}
                          <div className="pt-3 space-y-2 mt-2 border-t border-white/[0.06] min-w-0">
                            {messages
                              .filter((m) => m.recipientType === 'announcement' && m.recipientId === ann.id)
                              .map((c) => (
                                <div key={c.id} className="flex flex-col bg-[#0B0C0E] px-3 py-2 rounded-lg border border-white/[0.06] min-w-0">
                                  <span className="text-[11px] font-medium text-zinc-200 mb-0.5">{c.senderName}</span>
                                  <span className="text-[13px] text-zinc-400 break-words">{c.content}</span>
                                </div>
                              ))}
                            
                            {/* Comment Input */}
                            {!isArchived && (
                              <form onSubmit={(e) => handlePostAnnComment(e, ann.id)} className="flex items-center space-x-2 pt-1 min-w-0">
                                <input
                                  type="text"
                                  placeholder="Add class comment..."
                                  value={annCommentInputs[ann.id] || ''}
                                  onChange={(e) => setAnnCommentInputs((prev) => ({ ...prev, [ann.id]: e.target.value }))}
                                  className="flex-1 min-w-0 bg-[#0B0C0E] border border-white/[0.08] rounded-lg px-3.5 py-2 text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/50 transition-colors"
                                />
                                <button
                                  type="submit"
                                  disabled={!annCommentInputs[ann.id]?.trim()}
                                  className="p-2 rounded-lg bg-white/[0.06] text-zinc-300 hover:text-white hover:bg-white/[0.1] disabled:opacity-40 transition shrink-0"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              </form>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Right Column: Classroom Realtime Chat with Moving Silver Border & Slide Drawer */}
                {(() => {
                  const unreadChatCount = currentUserRole === 'teacher' 
                    ? (members || []).filter(m => {
                        if (m.role === 'teacher') return false;
                        const studentMsgs = (messages || []).filter(msg => (msg.senderId === m.userId && (msg.recipientType === 'teacher' || msg.recipientType === 'direct')));
                        const latestMsg = studentMsgs[studentMsgs.length - 1];
                        return Boolean(latestMsg && latestMsg.senderId === m.userId);
                      }).length
                    : (messages || []).filter(m => m.recipientType === 'direct' && m.recipientId === currentUserId).length;

                  if (!isChatExpanded) {
                    return (
                      <div
                        className="w-11 h-full flex flex-col items-center justify-between py-4 shrink-0 border-l border-white/[0.08] bg-[#0C0D10] hover:bg-[#121318] cursor-pointer transition-colors select-none group relative z-10"
                        onClick={() => { setIsChatExpanded(true); setIsChatPinned(true); }}
                        title="Open class chat"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <ChevronLeft className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
                          {unreadChatCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF9100] text-[#0B0C0E] text-[10px] font-semibold flex items-center justify-center">
                              {unreadChatCount}
                            </span>
                          )}
                        </div>

                        <span className="-rotate-90 whitespace-nowrap text-xs font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">
                          Class chat
                        </span>

                        <div className="flex flex-col items-center gap-2">
                          <MessageSquare className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors" />
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              connectionState === 'CONNECTED'
                                ? 'bg-emerald-400'
                                : connectionState === 'DISCONNECTED'
                                  ? 'bg-rose-400'
                                  : 'bg-amber-400'
                            }`}
                            title={`Connection: ${connectionState.toLowerCase()}`}
                          />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <>
                      {/* Responsive Backdrop on small/tablet/laptop viewports (< xl) */}
                      <div 
                        className="xl:hidden absolute inset-0 bg-black/60 z-20 transition-opacity"
                        onClick={() => { setIsChatExpanded(false); setIsChatPinned(false); }}
                      />

                      <div 
                        className="absolute right-0 top-0 bottom-0 h-full z-30 w-full sm:w-[380px] xl:w-96 xl:relative xl:z-20 xl:shrink-0 transition-all duration-300 flex border-l border-white/[0.08] bg-[#0C0D10] max-w-full min-w-0"
                      >
                        <div className="w-full h-full flex flex-col min-w-0">
                          <div className="flex flex-col overflow-hidden h-full min-w-0">
                          
                          {/* Chat Header */}
                          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between bg-[#0B0C0E] shrink-0 z-10">
                            {currentUserRole === 'teacher' && activeChatUserId !== null ? (
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <button 
                                  onClick={() => setActiveChatUserId(null)} 
                                  className="p-1 rounded-md hover:bg-white/[0.06] text-zinc-400 hover:text-white transition shrink-0"
                                >
                                  <ArrowLeft className="w-4 h-4" />
                                </button>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs font-semibold text-white truncate max-w-[160px]">
                                    {activeChatUserId === 'class' ? 'Class Announcements' : `${members.find(m => m.userId === activeChatUserId)?.userName || 'Student'}`}
                                  </span>
                                  <span className="text-[11px] text-zinc-400 truncate">
                                    {activeChatUserId === 'class' ? 'Class thread' : 'Direct message'}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                                  <MessageSquare className="w-3.5 h-3.5 text-zinc-300" />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <div className="flex items-center space-x-2 min-w-0">
                                    <h3 className="text-sm font-semibold text-white truncate">
                                      Class Chat
                                    </h3>
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        connectionState === 'CONNECTED'
                                          ? 'bg-emerald-400'
                                          : connectionState === 'DISCONNECTED'
                                            ? 'bg-rose-400'
                                            : 'bg-amber-400'
                                      }`}
                                    />
                                  </div>
                                  <span className="text-[11px] text-zinc-500 truncate">
                                    {currentUserRole === 'teacher' ? 'Student messages' : 'Course messages'}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Header Action Buttons (Status + Collapse) */}
                            <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                              {connectionState === 'CONNECTED' ? (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 font-medium whitespace-nowrap">
                                  Connected
                                </span>
                              ) : connectionState === 'DISCONNECTED' ? (
                                <button
                                  type="button"
                                  onClick={() => realtimeClientRef.current?.connect()}
                                  className="text-[11px] px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 hover:text-white border border-rose-500/25 font-medium whitespace-nowrap transition cursor-pointer"
                                  title="Reconnect live WebSocket"
                                >
                                  Reconnect
                                </button>
                              ) : (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 font-medium whitespace-nowrap">
                                  Connecting
                                </span>
                              )}
                              <button
                                onClick={() => { setIsChatExpanded(false); setIsChatPinned(false); }}
                                title="Collapse chat"
                                className="p-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-400 hover:text-white transition border border-white/[0.08] shrink-0"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {currentUserRole === 'teacher' && activeChatUserId === null ? (
                            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                              <div
                                onClick={() => setActiveChatUserId('class')}
                                className="flex items-center space-x-3 p-2.5 rounded-lg hover:bg-white/[0.05] cursor-pointer transition border border-transparent hover:border-white/[0.08]"
                              >
                                <div className="w-8 h-8 rounded-lg bg-[#FF9100]/10 border border-[#FF9100]/25 flex items-center justify-center text-[#FF9100] shrink-0">
                                  <MessageSquare className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-baseline">
                                    <span className="text-xs font-medium text-white">Class Thread</span>
                                    <span className="text-[10px] text-zinc-500">All</span>
                                  </div>
                                  <div className="text-[11px] text-zinc-400 truncate">Message the entire class</div>
                                </div>
                              </div>

                              <div className="pt-2.5 pb-1 px-2 text-[11px] font-medium text-zinc-500 flex justify-between items-center">
                                <span>Students</span>
                                <span className="text-[10px] text-zinc-500">Recent</span>
                              </div>

                              {filteredMembers
                                .filter((m) => m.role !== 'teacher')
                                .map((student) => {
                                  const studentMsgs = (messages || []).filter(m => 
                                    (m.senderId === student.userId && (m.recipientType === 'teacher' || m.recipientType === 'direct')) ||
                                    (m.senderId === currentUserId && m.recipientId === student.userId)
                                  );
                                  const latestMsg = studentMsgs[studentMsgs.length - 1];
                                  const latestTs = latestMsg?.createdAt || 0;
                                  const hasUnread = latestMsg && latestMsg.senderId === student.userId;
                                  return { student, studentMsgs, latestMsg, latestTs, hasUnread };
                                })
                                .sort((a, b) => b.latestTs - a.latestTs)
                                .map(({ student, latestMsg, hasUnread }) => (
                                  <div
                                    key={student.userId}
                                    onClick={() => setActiveChatUserId(student.userId)}
                                    className="flex items-center space-x-3 p-2.5 rounded-lg hover:bg-white/[0.05] cursor-pointer transition border border-transparent hover:border-white/[0.08]"
                                  >
                                    <div className="relative shrink-0">
                                      <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center font-medium text-zinc-200 text-xs">
                                        {student.userName.charAt(0) || '?'}
                                      </div>
                                      {hasUnread && (
                                        <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-[#FF9100] rounded-full border-2 border-[#0C0D10]" />
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex justify-between items-baseline">
                                        <span className={`text-xs truncate ${hasUnread ? 'font-semibold text-white' : 'font-medium text-zinc-200'}`}>{student.userName || 'Student'}</span>
                                        {latestMsg && (
                                          <span className={`text-[10px] ${hasUnread ? 'text-[#FF9100]' : 'text-zinc-500'} shrink-0 ml-1`}>
                                            {new Date(latestMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                          </span>
                                        )}
                                      </div>
                                      <div className={`text-[11px] truncate ${hasUnread ? 'text-zinc-200 font-medium' : 'text-zinc-500'}`}>
                                        {latestMsg ? latestMsg.content : 'No messages yet'}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                            </div>
                          ) : (
                            <div 
                              ref={chatMessagesContainerRef} 
                              className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 custom-scrollbar"
                            >
                              {(() => {
                                const effectiveChatId = activeChatUserId || 'class';
                                const displayedMessages = messages.filter(m => {
                                  if (m.recipientType === 'announcement') return false;
                                  if (currentUserRole === 'teacher' && effectiveChatId !== 'class') {
                                    return (m.senderId === effectiveChatId && (m.recipientType === 'teacher' || m.recipientType === 'direct')) ||
                                           (m.senderId === currentUserId && m.recipientId === effectiveChatId);
                                  }
                                  if (m.recipientType === 'class') return true;
                                  if (m.recipientType === 'teacher' && m.senderId === currentUserId) return true;
                                  if (m.recipientType === 'direct' && m.recipientId === currentUserId) return true;
                                  if (m.recipientType === 'direct' && m.senderId === currentUserId) return true;
                                  return false;
                                });

                                if ((displayedMessages?.length ?? 0) === 0) {
                                  return (
                                    <div className="text-center text-xs text-zinc-500 py-16 flex flex-col items-center justify-center space-y-2">
                                      <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-500">
                                        <MessageSquare className="w-4 h-4" />
                                      </div>
                                      <span>No messages yet.</span>
                                    </div>
                                  );
                                }

                                return displayedMessages.map((m) => {
                                  const isMe = m.senderId === currentUserId;
                                  return (
                                    <div
                                      key={m.id}
                                      className={`flex flex-col space-y-1 ${isMe ? 'items-end' : 'items-start'} max-w-full`}
                                    >
                                      <div className="flex items-center space-x-1.5 text-[10px] text-zinc-500 max-w-full">
                                        <span className="font-medium text-zinc-400 truncate max-w-[140px]">{m.senderName || (m.senderRole === 'student' ? 'Student' : 'Instructor')}</span>
                                        <span className="text-zinc-600">-</span>
                                        <span className="capitalize shrink-0">{m.senderRole}</span>
                                      </div>
                                      <div
                                        className={`px-3 py-2 text-xs max-w-[85%] leading-relaxed break-words ${
                                          isMe
                                            ? 'bg-[#1D1F27] text-zinc-100 rounded-xl rounded-br-sm border border-white/[0.1]'
                                            : 'bg-[#131419] text-zinc-200 rounded-xl rounded-bl-sm border border-white/[0.07]'
                                        }`}
                                      >
                                        <div className="break-words">{m.content}</div>
                                        <div className="text-[10px] text-zinc-500 text-right mt-1 flex items-center justify-end space-x-1 shrink-0">
                                          <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                          {isMe && <CheckCheck className="w-3 h-3 text-zinc-400 ml-0.5 inline" />}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          )}

                          {/* Chat Input Bar */}
                          {!(currentUserRole === 'teacher' && activeChatUserId === null) && (
                            !isArchived ? (
                              <form onSubmit={handleSendMessage} className="p-2.5 border-t border-white/[0.08] bg-[#0B0C0E] flex space-x-2 items-center shrink-0 min-w-0">
                                <input
                                  type="text"
                                  placeholder={
                                    currentUserRole === 'teacher' 
                                      ? (activeChatUserId === 'class' ? "Type a message to class..." : "Message student...") 
                                      : "Message teachers..."
                                  }
                                  value={newChatText}
                                  onChange={(e) => setNewChatText(e.target.value)}
                                  onFocus={() => setIsChatPinned(true)}
                                  className="flex-1 min-w-0 bg-[#121317] border border-white/[0.09] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                                />
                                <button
                                  type="submit"
                                  className="w-8 h-8 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold flex items-center justify-center transition shrink-0"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              </form>
                            ) : (
                              <div className="p-3 border-t border-white/[0.08] bg-[#0B0C0E] text-center text-xs text-zinc-500 shrink-0">
                                Chat is disabled for archived classrooms
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

            {/* TAB 2: People & Roster Management */}
            {activeTab === 'people' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                {/* Header with Search & Count */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h3 className="text-base font-semibold text-white">Course Members & Roster</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Manage enrolled students, check attendance presence, and adjust class permissions.
                    </p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search student or email..."
                        value={searchMemberQuery}
                        onChange={(e) => setSearchMemberQuery(e.target.value)}
                        className="bg-[#101114] border border-white/[0.1] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                      />
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-[#101114] border border-white/[0.08] text-xs font-mono text-zinc-300">
                      {new Set(members.map(m => m.userEmail || m.userId)).size} Enrolled
                    </span>
                  </div>
                </div>

                {/* Instructors Section */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-medium text-zinc-400">Instructors</h4>
                  <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden divide-y divide-white/[0.06]">
                    <div className="p-4 flex items-center justify-between hover:bg-white/[0.02] transition">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center font-medium text-zinc-200 text-sm">
                          {selectedClassroom.teacherName?.charAt(0) || 'T'}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white flex items-center space-x-2">
                            <span>{selectedClassroom.teacherName || 'Course Instructor'}</span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FF9100]/10 text-[#FF9100]">
                              Instructor
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400">{selectedClassroom.teacherEmail || (currentUserRole === 'teacher' ? currentUserEmail : 'instructor@cortex.edu')}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span className="text-xs text-zinc-400">Available</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Students Section */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-medium text-zinc-400">
                      Students ({(filteredMembers || []).filter((m) => m.role !== 'teacher').length})
                    </h4>
                  </div>

                  <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden divide-y divide-white/[0.06]">
                    {(filteredMembers || []).filter((m) => m.role !== 'teacher').length === 0 ? (
                      <div className="p-8 text-center text-xs text-zinc-500">
                        No students enrolled yet or matching search filter. Share the join code with your students.
                      </div>
                    ) : (
                      filteredMembers
                        .filter((m) => m.role !== 'teacher')
                        .map((member) => (
                          <div
                            key={member.id}
                            className="p-3.5 flex items-center justify-between hover:bg-white/[0.02] transition"
                          >
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center font-medium text-zinc-200 text-xs">
                                {member.userName.charAt(0)}
                              </div>
                              <div>
                                <div className="text-xs font-medium text-white">{member.userName}</div>
                                <div className="text-[11px] text-zinc-500">
                                  {member.userEmail || `${member.userId}@student.cortex.edu`}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center space-x-4">
                              {/* Presence Badge */}
                              <div className="flex items-center space-x-1.5">
                                <div className={`w-1.5 h-1.5 rounded-full ${member.isOnline ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                                <span className="text-xs text-zinc-400">{member.isOnline ? 'Online now' : 'Offline'} {member.status === 'suspended' && <span className="text-rose-400 font-medium ml-1.5">(Suspended)</span>}</span>
                              </div>

                              <span className="text-[11px] text-zinc-500 font-mono hidden md:inline">
                                Joined {new Date(member.joinedAt).toLocaleDateString()}
                              </span>

                              {/* Actions for Instructor */}
                              {currentUserRole === 'teacher' && !isArchived && (
                                <div className="flex items-center space-x-1.5 pl-2 border-l border-white/[0.06]">
                                  <button
                                    onClick={() => {
                                      setActiveChatUserId(member.userId);
                                      setActiveTab('stream');
                                      setIsChatExpanded(true);
                                      setIsChatPinned(true);
                                    }}
                                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-300 hover:text-white transition"
                                    title="Direct Message"
                                  >
                                    Message
                                  </button>
                                  <button
                                    onClick={() => handleSuspendMember(member, member.status === 'suspended' ? 'restore' : 'suspend')}
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                                      member.status === 'suspended'
                                        ? 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20'
                                        : 'bg-white/[0.05] border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.09]'
                                    }`}
                                    title={member.status === 'suspended' ? "Restore Access" : "Suspend student"}
                                  >
                                    {member.status === 'suspended' ? 'Restore' : 'Suspend'}
                                  </button>
                                  <button
                                    onClick={() => setMemberToRemove(member)}
                                    className="p-1.5 rounded-md hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 border border-transparent hover:border-rose-500/25 transition flex items-center text-xs"
                                    title="Remove student"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Assignments & Lab (LeetCode-style Clean Problemset Catalog) */}
            {activeTab === 'assignments' && (
              <div className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6">
                {/* Header & Controls Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-3">
                      <h3 className="text-lg font-semibold text-white flex items-center space-x-2">
                        <Code2 className="w-4 h-4 text-[#FF9100]" />
                        <span>Problem Sets & Challenges</span>
                      </h3>
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-300">
                        {(assignments?.length ?? 0)} {(assignments?.length ?? 0) === 1 ? 'Problem' : 'Problems'}
                      </span>
                      {currentUserRole === 'student' && (assignments?.length ?? 0) > 0 && (
                        <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Solved: {solvedCount} / {(assignments?.length ?? 0)}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      Explore coding challenges, test your solutions against unit benchmarks, and submit for autograding.
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    {currentUserRole === 'teacher' && !isArchived && (
                      <button
                        onClick={() => router.push(`/classroom/${selectedClassroom?.id}/assignments/builder/new`)}
                        className="px-3.5 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>New Problem</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#101114] border border-white/[0.08] p-3 rounded-xl">
                  {/* Search Input */}
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search questions by title, language, or keyword..."
                      value={asgSearchQuery}
                      onChange={(e) => setAsgSearchQuery(e.target.value)}
                      className="w-full bg-[#0B0C0E] border border-white/[0.09] rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                    />
                    {asgSearchQuery && (
                      <button 
                        onClick={() => setAsgSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Difficulty & Status Filters */}
                  <div className="flex items-center space-x-1.5 overflow-x-auto text-xs">
                    {(['all', 'easy', 'medium', 'hard'] as const).map((diff) => (
                      <button
                        key={diff}
                        onClick={() => setAsgDifficultyFilter(diff)}
                        className={`px-3 py-1 rounded-lg font-medium capitalize text-xs transition ${
                          asgDifficultyFilter === diff
                            ? 'bg-white/[0.09] text-white border border-white/[0.12]'
                            : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                    {currentUserRole === 'student' && (
                      <div className="border-l border-white/[0.08] pl-2 ml-1 flex space-x-1">
                        {(['all', 'solved', 'unsolved'] as const).map((st) => (
                          <button
                            key={st}
                            onClick={() => setAsgStatusFilter(st)}
                            className={`px-2.5 py-1 rounded-lg font-medium capitalize text-xs transition ${
                              asgStatusFilter === st
                                ? 'bg-white/[0.09] text-white border border-white/[0.12]'
                                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Problem Table */}
                <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.08] text-xs font-medium text-zinc-400 bg-[#0B0C0E]">
                    <div className="flex items-center space-x-4">
                      <span className="w-6 text-center">Status</span>
                      <span>Question & Description</span>
                    </div>
                    <div className="flex items-center space-x-6 sm:space-x-8">
                      <span>Difficulty</span>
                      <span className="w-64 text-right pr-2 hidden sm:block">Language / Action</span>
                    </div>
                  </div>

                  {(filteredAssignments?.length ?? 0) === 0 ? (
                    <div className="py-16 text-center space-y-2.5">
                      <Code2 className="w-8 h-8 text-zinc-600 mx-auto" />
                      <p className="text-sm font-medium text-zinc-300">No questions found</p>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                        {(assignments?.length ?? 0) === 0
                          ? 'No assignments have been published in this classroom yet.'
                          : 'No questions match your current search and difficulty filters.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {filteredAssignments.map((asg, idx) => {
                        const mySub = submissions.find(
                          (s) => s.assignmentId === asg.id && s.studentId === currentUserId
                        );
                        const isSolved = mySub ? (mySub.score >= 70 || mySub.status === 'completed') : false;
                        const isAttempted = !!mySub;

                        const diffLower = asg.difficulty?.toLowerCase();
                        const diffBadgeClass =
                          diffLower === 'easy'
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                            : diffLower === 'hard'
                            ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
                            : 'text-amber-400 bg-amber-500/10 border-amber-500/20';

                        const daysLeft = Math.round((asg.dueAt - Date.now()) / 86400000);

                        return (
                          <div
                            key={asg.id}
                            onClick={() => router.push(`/classroom/${selectedClassroom?.id}/assignments/${asg.id}/solve`)}
                            className="group flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.03] transition-colors duration-150 cursor-pointer"
                          >
                            <div className="flex items-center space-x-4 min-w-0 pr-4 flex-1">
                              <div className="w-6 flex items-center justify-center shrink-0">
                                {isSolved ? (
                                  <span title="Solved">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  </span>
                                ) : isAttempted ? (
                                  <span title={`Attempted (${mySub?.score} pts)`}>
                                    <Clock className="w-4 h-4 text-amber-400" />
                                  </span>
                                ) : (
                                  <div className="w-2.5 h-2.5 rounded-full border border-zinc-600 group-hover:border-zinc-400 transition" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center space-x-2">
                                  <span className="text-zinc-500 font-mono text-xs">
                                    {idx + 1}.
                                  </span>
                                  <h4 className="text-sm font-medium text-white group-hover:text-[#FF9100] transition truncate">
                                    {asg.title}
                                  </h4>
                                </div>
                                <p className="text-xs text-zinc-400 truncate mt-0.5 max-w-xl">
                                  {asg.description || asg.instructions}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center space-x-6 shrink-0">
                              <span
                                className={`text-[11px] font-medium px-2.5 py-0.5 rounded-md border capitalize ${diffBadgeClass}`}
                              >
                                {asg.difficulty || 'Medium'}
                              </span>

                              <div className="relative w-64 h-8 flex items-center justify-end">
                                <div className="flex items-center space-x-3 transition-opacity duration-150 group-hover:opacity-0 group-hover:pointer-events-none">
                                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/[0.05] text-zinc-300 border border-white/[0.08]">
                                    {asg.language.toUpperCase()}
                                  </span>
                                  <span className="text-xs font-mono text-zinc-300">
                                    {asg.maxMarks} pts
                                  </span>
                                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                                    {daysLeft >= 0 ? `Due in ${daysLeft}d` : 'Past due'}
                                  </span>
                                </div>

                                <div className="absolute inset-y-0 right-0 flex items-center space-x-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none group-hover:pointer-events-auto">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      router.push(`/classroom/${selectedClassroom?.id}/assignments/${asg.id}/solve`);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center space-x-1.5 cursor-pointer transition"
                                    title="Solve Challenge in Cortex IDE"
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>Solve</span>
                                  </button>

                                  {currentUserRole === 'teacher' && (
                                    <>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(`/classroom/${selectedClassroom?.id}/submissions`);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-zinc-200 text-xs font-medium cursor-pointer transition"
                                        title="Review Submissions"
                                      >
                                        Submissions
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(`/classroom/${selectedClassroom?.id}/assignments/builder/${asg.id}`);
                                        }}
                                        className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-zinc-300 hover:text-white cursor-pointer transition"
                                        title="Edit Assignment"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: Online Examinations */}
            {activeTab === 'examinations' && selectedClassroom && (
              <ExaminationsTab
                classroomId={selectedClassroom.id}
                isTeacher={currentUserRole === 'teacher'}
                currentUser={{
                  id: currentUserId,
                  name: currentUserName,
                  email: currentUserEmail,
                }}
                initialLaunchToken={deepLinkLaunchToken || undefined}
                initialExamId={deepLinkExamId || undefined}
              />
            )}

            {/* TAB: Project Teams & Formation Studio */}
            {activeTab === 'teams' && selectedClassroom && (
              <div className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-6 lg:p-8">
                <TeamsTab
                  classroomId={selectedClassroom.id}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  currentUserName={currentUserName}
                  currentUserEmail={currentUserEmail}
                  getAuthHeaders={getAuthHeaders}
                  showToast={showToast}
                />
              </div>
            )}


            {/* TAB 5: Grades & Feedback */}
            {activeTab === 'grades' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h3 className="text-base font-semibold text-white">Submissions & Gradebook</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Review automated test scores, adjust marks, write feedback, and release grades.
                    </p>
                  </div>
                  <div className="flex space-x-2.5">
                    <button 
                      onClick={() => router.push(`/classroom/${selectedClassroom?.id}/submissions`)}
                      className="px-3.5 py-2 bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-200 text-xs font-medium rounded-lg transition"
                    >
                      View All Submissions
                    </button>
                    <button 
                      onClick={() => router.push(`/classroom/${selectedClassroom?.id}/grades`)}
                      className="px-3.5 py-2 bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] text-xs font-semibold rounded-lg transition"
                    >
                      Open Gradebook Grid
                    </button>
                  </div>
                </div>

                <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B0C0E] border-b border-white/[0.08] text-zinc-400 text-xs font-medium">
                      <tr>
                        <th className="px-4 py-3 font-medium">Student</th>
                        <th className="px-4 py-3 font-medium">Assignment</th>
                        <th className="px-4 py-3 font-medium">Language</th>
                        <th className="px-4 py-3 font-medium">Auto Score</th>
                        <th className="px-4 py-3 font-medium">Final Grade</th>
                        <th className="px-4 py-3 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                      {submissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-white/[0.03] transition">
                          <td className="px-4 py-3 font-medium text-white">{sub.studentName}</td>
                          <td className="px-4 py-3 text-zinc-300">{sub.assignmentTitle}</td>
                          <td className="px-4 py-3 font-mono text-zinc-400 text-[11px]">{sub.language}</td>
                          <td className="px-4 py-3 font-mono text-zinc-200">{sub.score} / {sub.maxScore}</td>
                          <td className="px-4 py-3 font-mono font-medium text-white">{sub.grade ? `${sub.grade.finalScore} / ${sub.maxScore}` : 'Pending'}</td>
                          <td className="px-4 py-3">
                            {currentUserRole === 'teacher' ? (
                              <button
                                onClick={() => router.push(`/classroom/${selectedClassroom?.id}/submissions/${sub.id}`)}
                                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 font-medium text-xs transition"
                              >
                                Review & Grade
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">Submitted</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 6: Resources */}
            {activeTab === 'resources' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-white">Course Materials & Handouts</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Syllabus, starter code repositories, lecture slide decks, and reference guides.
                      </p>
                    </div>
                    {currentUserRole === 'teacher' && !isArchived && (
                      <button
                        onClick={() => setIsCreateResourceModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold text-xs transition flex items-center space-x-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Resource</span>
                      </button>
                    )}
                  </div>


                <div className="flex flex-col space-y-3 max-w-2xl pb-24">
                  {(resources?.length ?? 0) === 0 ? (
                    <div className="p-8 text-center bg-[#101114] border border-white/[0.08] rounded-xl text-zinc-400 text-xs">
                      No course resources uploaded yet.
                    </div>
                  ) : (
                    (resources || []).map((res) => (
                      <ResourceBranchingCard
                        key={res.id}
                        resource={res}
                        role={currentUserRole || 'viewer'}
                        onDelete={handleDeleteResource}
                      />
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: Leaderboard */}
            {activeTab === 'leaderboard' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#0B0C0E] flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Award className="w-4 h-4 text-[#FF9100]" />
                      <span className="text-xs font-semibold text-white">Algorithm Mastery Leaderboard</span>
                    </div>
                  </div>

                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B0C0E] border-b border-white/[0.08] text-zinc-400 text-xs font-medium">
                      <tr>
                        <th className="px-4 py-3 font-medium">Rank</th>
                        <th className="px-4 py-3 font-medium">Student</th>
                        <th className="px-4 py-3 font-medium">Total Points</th>
                        <th className="px-4 py-3 font-medium">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                      {leaderboard.map((entry) => (
                        <tr key={entry.studentId} className="hover:bg-white/[0.03] transition">
                          <td className="px-4 py-3 font-medium font-mono text-zinc-400">#{entry.rank}</td>
                          <td className="px-4 py-3 font-medium text-white">{entry.studentName}</td>
                          <td className="px-4 py-3 font-mono font-medium text-white">{entry.points} pts</td>
                          <td className="px-4 py-3 font-mono text-zinc-300">{entry.accuracy}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            
            {/* TAB 9: Teacher Analytics */}
            {activeTab === 'analytics' && currentUserRole === 'teacher' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-white">Classroom Analytics Overview</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">Student engagement and grading summary</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateClassSummary}
                      disabled={isLoadingClassSummary}
                      className="px-3 py-1.5 bg-[#0A0A0A] hover:bg-[#212121] text-[#E5E5E5] text-xs font-medium rounded-md border border-[#525252] transition shadow-sm disabled:opacity-50"
                    >
                      {isLoadingClassSummary ? 'Summarizing...' : classSummary ? 'Refresh summary' : 'Class summary'}
                    </button>
                    <button 
                      onClick={handleExportAnalyticsCSV}
                      className="px-3 py-1.5 bg-[#0A0A0A] hover:bg-[#212121] text-[#E5E5E5] text-xs font-medium rounded-md border border-[#525252] transition shadow-sm"
                    >
                      Export CSV Report
                    </button>
                  </div>
                </div>

                {classSummary && (
                  <div className="bg-[#0b0c0e] border border-white/[0.1] rounded-xl p-4 space-y-2">
                    <div className="text-xs font-medium text-zinc-100">{classSummary.headline}</div>
                    <ul className="space-y-1 text-xs text-zinc-400 list-disc list-inside">
                      {classSummary.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {analytics ? (
                  <div className="space-y-6">
                    {/* Top Level KPIs */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="bg-[#101114] border border-white/[0.08] p-5 rounded-xl flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-400">Active Students</span>
                          <Users className="w-4 h-4 text-zinc-500" />
                        </div>
                        <span className="text-2xl font-semibold text-white tabular-nums">{analytics.totalStudents}</span>
                      </div>
                      
                      <div className="bg-[#101114] border border-white/[0.08] p-5 rounded-xl flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-400">Average Score</span>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </div>
                        <span className="text-2xl font-semibold text-white tabular-nums">{analytics.averageScore}%</span>
                      </div>

                      <div className="bg-[#101114] border border-white/[0.08] p-5 rounded-xl flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-400">Completion Rate</span>
                          <Activity className="w-4 h-4 text-[#FF9100]" />
                        </div>
                        <span className="text-2xl font-semibold text-white tabular-nums">{analytics.completionRate}%</span>
                      </div>

                      <div className="bg-[#101114] border border-white/[0.08] p-5 rounded-xl flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-400">Students At Risk</span>
                          <AlertTriangle className="w-4 h-4 text-rose-400" />
                        </div>
                        <span className="text-2xl font-semibold text-white tabular-nums">{analytics.atRiskCount}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Submissions Trend */}
                      <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
                        <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0B0C0E]">
                          <h4 className="text-xs font-semibold text-white">Recent Submissions Trend</h4>
                        </div>
                        <div className="p-6 flex-1 flex flex-col items-center justify-center min-h-[240px]">
                          <div className="w-full flex items-end justify-between h-40 gap-2">
                            {(analytics.recentTrend || []).map((val, i) => (
                              <div key={i} className="w-full bg-white/[0.04] rounded-t-sm relative group transition-colors" style={{ height: '100%' }}>
                                <div 
                                  className="absolute bottom-0 w-full bg-[#FF9100]/75 group-hover:bg-[#FF9100] rounded-t-sm transition-all duration-200"
                                  style={{ height: `${val}%` }}
                                ></div>
                              </div>
                            ))}
                          </div>
                          <div className="w-full flex justify-between text-[11px] text-zinc-500 font-mono mt-3">
                            <span>2w ago</span>
                            <span>Today</span>
                          </div>
                        </div>
                      </div>

                      {/* Active Submissions List */}
                      <div className="bg-[#101114] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
                        <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0B0C0E]">
                          <h4 className="text-xs font-semibold text-white">Top Performing Students</h4>
                        </div>
                        <div className="p-0 overflow-y-auto max-h-[300px]">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#0B0C0E] border-b border-white/[0.08] text-zinc-400 text-xs sticky top-0">
                              <tr>
                                <th className="px-5 py-3 font-medium">Student Name</th>
                                <th className="px-5 py-3 font-medium text-right">Avg Score</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                              {leaderboard.slice(0, 5).map((l, i) => (
                                <tr key={l.studentId} className="hover:bg-white/[0.03] transition group">
                                  <td className="px-5 py-3 font-medium flex items-center space-x-3">
                                    <span className="w-5 h-5 rounded-full bg-white/[0.06] flex items-center justify-center text-[10px] font-medium text-zinc-400">
                                      {i + 1}
                                    </span>
                                    <span className="text-white">{l.studentName}</span>
                                  </td>
                                  <td className="px-5 py-3 font-mono font-medium text-white text-right">{l.accuracy}%</td>
                                </tr>
                              ))}
                              {(leaderboard?.length ?? 0) === 0 && (
                                <tr>
                                  <td colSpan={2} className="px-5 py-8 text-center text-zinc-500">No student performance data available yet.</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-zinc-400">
                    <BarChart2 className="w-10 h-10 mb-3 opacity-30" />
                    <p className="text-xs">Analytics data is not yet available for this classroom.</p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 8: Settings (Teacher only) */}
            {activeTab === 'settings' && currentUserRole === 'teacher' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-6 max-w-4xl">
                <div className="border-b border-white/[0.08] pb-4">
                  <h3 className="text-base font-semibold text-white">Classroom Settings & Governance</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Configure classroom details, manage join codes, student permissions, and lifecycle.
                  </p>
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-5">
                  {/* General Configuration */}
                  <div className="bg-[#101114] border border-white/[0.08] rounded-xl p-5 space-y-4">
                    <h4 className="text-xs font-semibold text-zinc-200 flex items-center space-x-2">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
                      <span>General Information</span>
                    </h4>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1.5">
                        <label className="text-zinc-400 font-medium">Classroom Name</label>
                        <input
                          type="text"
                          required
                          value={settingsForm.name}
                          onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                          className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-zinc-400 font-medium">Course Code</label>
                        <input
                          type="text"
                          required
                          value={settingsForm.coursecode}
                          onChange={(e) => setSettingsForm({ ...settingsForm, coursecode: e.target.value })}
                          className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-zinc-400 font-medium">Section</label>
                        <input
                          type="text"
                          value={settingsForm.section}
                          onChange={(e) => setSettingsForm({ ...settingsForm, section: e.target.value })}
                          className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-zinc-400 font-medium">Subject / Department</label>
                        <input
                          type="text"
                          value={settingsForm.subject}
                          onChange={(e) => setSettingsForm({ ...settingsForm, subject: e.target.value })}
                          className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <label className="text-zinc-400 font-medium">Description</label>
                      <textarea
                        rows={2}
                        value={settingsForm.description}
                        onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })}
                        className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white resize-none focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Enrollment & Code Controls */}
                  <div className="bg-[#101114] border border-white/[0.08] rounded-xl p-5 space-y-4">
                    <h4 className="text-xs font-semibold text-zinc-200 flex items-center space-x-2">
                      <Users className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Joining & Enrollment</span>
                    </h4>

                    <div className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg text-xs">
                      <div>
                        <div className="font-medium text-white">Active Join Code</div>
                        <div className="text-zinc-500 text-[11px] mt-0.5">Students use this code to enroll in your class</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-sm font-semibold text-white px-3 py-1 bg-[#121317] border border-white/[0.1] rounded-md">
                          {selectedClassroom?.joincode || ''}
                        </span>
                        <button
                          type="button"
                          onClick={handleRegenerateCode}
                          className="px-3 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-200 text-xs transition flex items-center space-x-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Regenerate Code</span>
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg text-xs cursor-pointer">
                      <div>
                        <div className="font-medium text-white">Enable Student Self-Joining</div>
                        <div className="text-zinc-500 text-[11px] mt-0.5">When disabled, new students cannot join even with the code</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settingsForm.joinEnabled}
                        onChange={(e) => setSettingsForm({ ...settingsForm, joinEnabled: e.target.checked })}
                        className="w-4 h-4 rounded bg-[#121317] border-white/[0.2] text-[#FF9100] focus:ring-0"
                      />
                    </label>
                  </div>

                  {/* Permissions & Communication Policy */}
                  <div className="bg-[#101114] border border-white/[0.08] rounded-xl p-5 space-y-4">
                    <h4 className="text-xs font-semibold text-zinc-200 flex items-center space-x-2">
                      <Shield className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Communication & Privacy Controls</span>
                    </h4>

                    <div className="space-y-2 text-xs">
                      <label className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg cursor-pointer">
                        <div>
                          <div className="font-medium text-white">Allow Student Announcements / Posting</div>
                          <div className="text-zinc-500 text-[11px] mt-0.5">Allow students to publish posts to the class stream</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settingsForm.allowStudentPosting}
                          onChange={(e) => setSettingsForm({ ...settingsForm, allowStudentPosting: e.target.checked })}
                          className="w-4 h-4 rounded bg-[#121317] border-white/[0.2] text-[#FF9100] focus:ring-0"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg cursor-pointer">
                        <div>
                          <div className="font-medium text-white">Allow Student-to-Student Direct Messaging</div>
                          <div className="text-zinc-500 text-[11px] mt-0.5">Enforce DM privacy while preserving teacher oversight</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settingsForm.allowStudentMessaging}
                          onChange={(e) => setSettingsForm({ ...settingsForm, allowStudentMessaging: e.target.checked })}
                          className="w-4 h-4 rounded bg-[#121317] border-white/[0.2] text-[#FF9100] focus:ring-0"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg cursor-pointer">
                        <div>
                          <div className="font-medium text-white">Broadcast Real-time Presence Indicators</div>
                          <div className="text-zinc-500 text-[11px] mt-0.5">Show green active dots next to online classmates</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settingsForm.presenceVisibility}
                          onChange={(e) => setSettingsForm({ ...settingsForm, presenceVisibility: e.target.checked })}
                          className="w-4 h-4 rounded bg-[#121317] border-white/[0.2] text-[#FF9100] focus:ring-0"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3.5 bg-[#0B0C0E] border border-white/[0.06] rounded-lg cursor-pointer">
                        <div>
                          <div className="font-medium text-white">Show Full Student Roster to Class</div>
                          <div className="text-zinc-500 text-[11px] mt-0.5">Students can browse other members in the People tab</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settingsForm.memberVisibility}
                          onChange={(e) => setSettingsForm({ ...settingsForm, memberVisibility: e.target.checked })}
                          className="w-4 h-4 rounded bg-[#121317] border-white/[0.2] text-[#FF9100] focus:ring-0"
                        />
                      </label>

                      <div className="flex items-center justify-between p-3.5 bg-[#0A0A0A] rounded-xl gap-4">
                        <div>
                          <div className="font-semibold text-white">Default Student Help Rule</div>
                          <div className="text-[#E5E5E5] text-[11px]">Controls how much help new assignments can give students</div>
                        </div>
                        <select
                          value={settingsForm.defaultAIPolicy}
                          onChange={(e) => setSettingsForm({ ...settingsForm, defaultAIPolicy: e.target.value as any })}
                          className="bg-[#141519] border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-[#FF9100]"
                        >
                          <option value="hints_only">Hints only</option>
                          <option value="explain_only">Explain errors only</option>
                          <option value="full">Full help</option>
                          <option value="disabled">Off (no help)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-3">
                    <button
                      type="submit"
                      disabled={isSavingSettings}
                      className="px-5 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold text-xs transition disabled:opacity-50"
                    >
                      {isSavingSettings ? 'Saving Settings...' : 'Save & Apply Changes'}
                    </button>
                  </div>
                </form>

                {/* Danger Zone: Archive Classroom */}
                <div className="bg-[#101114] border border-white/[0.08] rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Classroom Lifecycle & Archive</h4>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Archiving freezes student postings, messaging, and joins while keeping submissions and grades safe.
                      </p>
                    </div>
                    {!isArchived ? (
                      <button
                        onClick={() => setIsConfirmArchiveOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 font-medium text-xs transition flex items-center space-x-1.5 shrink-0"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archive Classroom</span>
                      </button>
                    ) : (
                      <div className="flex items-center space-x-2.5 shrink-0">
                        <span className="px-3 py-1.5 rounded-lg bg-white/[0.05] text-zinc-400 text-xs font-medium">
                          Archived
                        </span>
                        {currentUserRole === 'teacher' && (
                          <button
                            onClick={() => setIsConfirmDeleteOpen(true)}
                            className="px-3.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-medium text-xs transition flex items-center space-x-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Classroom</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </main>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 p-8 text-center space-y-3">
            <Users className="w-10 h-10 text-zinc-600" />
            <h3 className="text-base font-semibold text-white">No Classroom Selected</h3>
            <p className="text-xs max-w-sm text-zinc-400 leading-relaxed">
              Select an existing classroom on the left sidebar, or create/join a new one to access assignments, real-time chats, and automated grading.
            </p>
          </div>
        )}
      </div>

        </div>
      {/* Modal: Create Classroom */}
      {isCreateClassModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-md w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h4 className="text-sm font-semibold text-white">Create New Classroom</h4>
              <button onClick={() => setIsCreateClassModalOpen(false)} className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-white/[0.06] transition" aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateClassroom} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Classroom Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed Systems & Concurrency"
                  value={createClassForm.name}
                  onChange={(e) => setCreateClassForm({ ...createClassForm, name: e.target.value })}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-zinc-300 font-medium">Course Code</label>
                  <input
                    type="text"
                    value={createClassForm.coursecode}
                    onChange={(e) => setCreateClassForm({ ...createClassForm, coursecode: e.target.value })}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-zinc-300 font-medium">Section</label>
                  <input
                    type="text"
                    value={createClassForm.section}
                    onChange={(e) => setCreateClassForm({ ...createClassForm, section: e.target.value })}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Description</label>
                <textarea
                  rows={2}
                  value={createClassForm.description}
                  onChange={(e) => setCreateClassForm({ ...createClassForm, description: e.target.value })}
                  placeholder="Overview of syllabus, prerequisites, and goals..."
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white resize-none focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsCreateClassModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold transition"
                >
                  Create Classroom
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Join Classroom with Code */}
      {isJoinClassModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-sm w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h4 className="text-sm font-semibold text-white">Join Classroom with Code</h4>
              <button onClick={() => setIsJoinClassModalOpen(false)} className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-white/[0.06] transition" aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleJoinClassroom} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Enter 6-8 digit Classroom Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CS201-LIVE"
                  value={joincodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2.5 text-white font-mono text-center tracking-widest uppercase text-sm focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-400">
                Ask your instructor for the classroom join code or invite link.
              </p>
              <div className="flex justify-end space-x-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsJoinClassModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold transition"
                >
                  Join Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Announcement */}
      {editingAnnouncement && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-md w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h4 className="text-sm font-semibold text-white">Edit Announcement</h4>
              <button onClick={() => setEditingAnnouncement(null)} className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-white/[0.06] transition" aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEditAnnouncement} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Title</label>
                <input
                  type="text"
                  required
                  value={editAnnTitle}
                  onChange={(e) => setEditAnnTitle(e.target.value)}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Content</label>
                <textarea
                  rows={4}
                  required
                  value={editAnnContent}
                  onChange={(e) => setEditAnnContent(e.target.value)}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white resize-none focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <label className="flex items-center space-x-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAnnPinned}
                  onChange={(e) => setEditAnnPinned(e.target.checked)}
                  className="rounded bg-[#0B0C0E] border-white/[0.2] text-[#FF9100] focus:ring-0"
                />
                <span>Pin to top of stream</span>
              </label>
              <div className="flex justify-end space-x-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setEditingAnnouncement(null)}
                  className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Announcement */}
      {annToDelete && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-sm w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center space-x-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-semibold text-white">Delete Announcement?</h4>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Are you sure you want to delete &ldquo;{annToDelete.title}&rdquo;? This will be removed from all student streams immediately.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setAnnToDelete(null)}
                className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAnnouncement}
                className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-semibold text-xs transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Remove Student */}
      {memberToRemove && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-sm w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center space-x-2.5 text-rose-400">
              <UserMinus className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-semibold text-white">Remove Student?</h4>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Are you sure you want to remove <strong className="text-white">{memberToRemove.userName}</strong> from {selectedClassroom?.name}? Their access will be revoked immediately.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setMemberToRemove(null)}
                className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleRemoveMember}
                className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-semibold text-xs transition"
              >
                Confirm Removal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Archive Classroom */}
      {isConfirmArchiveOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-md w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center space-x-2.5 text-amber-400">
              <Archive className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-semibold text-white">Archive &ldquo;{selectedClassroom?.name}&rdquo;?</h4>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Archiving locks the classroom into permanent read-only mode. Students can view historical grades and assignments, but no new posts, messages, or enrollments will be accepted.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsConfirmArchiveOpen(false)}
                className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleArchiveClassroom}
                className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 font-semibold text-xs transition"
              >
                Confirm Archive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Classroom */}
      {isConfirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-md w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center space-x-2.5 text-rose-400">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-semibold text-white">Permanently Delete &ldquo;{selectedClassroom?.name}&rdquo;?</h4>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              This action is <span className="font-semibold text-rose-400">irreversible</span>. It will permanently delete this classroom, all its assignments, student submissions, grades, and resources. You cannot undo this.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteClassroom}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Publish Assignment */}
      {isCreateAsgModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121317] border border-white/[0.09] rounded-xl p-6 max-w-xl w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h4 className="text-sm font-semibold text-white">Publish New Assignment</h4>
              <button onClick={() => setIsCreateAsgModalOpen(false)} className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-white/[0.06] transition" aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateAssignment} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-medium">Assignment Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dynamic Programming: Coin Change Problem"
                  value={createAsgForm.title}
                  onChange={(e) => setCreateAsgForm({ ...createAsgForm, title: e.target.value })}
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-zinc-300 font-medium">Language</label>
                  <select
                    value={createAsgForm.language}
                    onChange={(e) => setCreateAsgForm({ ...createAsgForm, language: e.target.value })}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  >
                    <option value="python">Python 3.12</option>
                    <option value="cpp">C++ 20</option>
                    <option value="typescript">TypeScript</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-zinc-300 font-medium">Difficulty</label>
                  <select
                    value={createAsgForm.difficulty}
                    onChange={(e) => setCreateAsgForm({ ...createAsgForm, difficulty: e.target.value })}
                    className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[#E5E5E5] font-medium">Student Help Rule:</label>
                <select
                  value={createAsgForm.aiPolicy}
                  onChange={(e) => setCreateAsgForm({ ...createAsgForm, aiPolicy: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-[#525252] rounded-lg px-3 py-2 text-white"
                >
                  <option value="hints_only">Hints only (clues without solution)</option>
                  <option value="explain_only">Explain errors only</option>
                  <option value="full">Full help</option>
                  <option value="disabled">Off (no help)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[#E5E5E5] font-medium">Instructions & Constraints:</label>
                <textarea
                  rows={3}
                  value={createAsgForm.instructions}
                  onChange={(e) => setCreateAsgForm({ ...createAsgForm, instructions: e.target.value })}
                  placeholder="Explain requirements, time complexity O(N), etc..."
                  className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-3 py-2 text-white resize-none focus:outline-none focus:border-[#FF9100]/60 transition-colors"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsCreateAsgModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold transition"
                >
                  Publish Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-lg bg-[#14151A] border border-white/[0.1] text-zinc-100 text-xs shadow-xl flex items-center space-x-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
      </div>
    </div>
  );
}

