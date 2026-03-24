/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  auth, db, storage 
} from './firebase';
import { 
  signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, User 
} from 'firebase/auth';
import { 
  collection, query, where, onSnapshot, addDoc, updateDoc, doc, deleteDoc, serverTimestamp, getDoc, setDoc, Timestamp
} from 'firebase/firestore';
import { 
  ref, uploadBytes, getDownloadURL 
} from 'firebase/storage';
import { 
  Music, Upload, Trash2, ShieldAlert, CheckCircle, Clock, LogOut, Plus, ExternalLink, AlertTriangle, User as UserIcon, Shield, Newspaper, Mail, Send, ChevronRight, BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

// --- Types ---
interface Release {
  id: string;
  title: string;
  artist: string;
  type: 'audio' | 'video';
  audioUrl?: string;
  videoUrl?: string;
  coverUrl?: string;
  status: 'pending' | 'distributed' | 'removed';
  platforms?: {
    youtube?: boolean;
    audiomack?: boolean;
    bandcamp?: boolean;
    soundcloud?: boolean;
    vevo?: boolean;
    xite?: boolean;
    pluto?: boolean;
    apple?: boolean;
  };
  createdAt: any;
  userId: string;
  violationReason?: string;
}

interface Article {
  id: string;
  title: string;
  content: string;
  author: string;
  imageUrl?: string;
  createdAt: any;
}

interface UserProfile {
  email: string;
  role: 'admin' | 'user';
  displayName?: string;
}

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', className = '', disabled = false, type = 'button' }: any) => {
  const base = "px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: any = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm",
    secondary: "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50",
    danger: "bg-red-600 text-white hover:bg-red-700",
    ghost: "text-gray-600 hover:bg-gray-100",
    outline: "border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50",
    success: "bg-green-600 text-white hover:bg-green-700"
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
};

const Input = ({ label, ...props }: any) => (
  <div className="space-y-1">
    <label className="text-sm font-medium text-gray-700">{label}</label>
    <input 
      {...props} 
      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
    />
  </div>
);

const Select = ({ label, options, ...props }: any) => (
  <div className="space-y-1">
    <label className="text-sm font-medium text-gray-700">{label}</label>
    <select 
      {...props} 
      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all bg-white"
    >
      {options.map((opt: any) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const Card = ({ children, className = "" }: any) => (
  <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${className}`}>
    {children}
  </div>
);

// --- Video Generator Component ---
const VideoGenerator = ({ onGenerated }: { onGenerated: (blob: Blob) => void }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const generateVideo = async () => {
    if (!audioFile || !imageFile || !canvasRef.current) return;

    setIsGenerating(true);
    setProgress(0);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const audio = audioRef.current!;

    // Load Image
    const img = new Image();
    img.src = URL.createObjectURL(imageFile);
    await new Promise(resolve => img.onload = resolve);

    // Setup Audio
    audio.src = URL.createObjectURL(audioFile);
    await new Promise(resolve => audio.onloadedmetadata = resolve);

    // Setup Canvas Stream
    const canvasStream = canvas.captureStream(30); // 30 FPS
    
    // Setup Audio Stream
    const audioContext = new AudioContext();
    const source = audioContext.createMediaElementSource(audio);
    const destination = audioContext.createMediaStreamDestination();
    source.connect(destination);
    source.connect(audioContext.destination);
    const audioStream = destination.stream;

    // Combine Streams
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioStream.getAudioTracks()
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm;codecs=vp9,opus' });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      onGenerated(blob);
      setIsGenerating(false);
    };

    // Draw Loop
    const draw = () => {
      if (audio.paused || audio.ended) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      // Add some "divine" text overlay
      ctx.fillStyle = 'white';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'black';
      ctx.fillText("I'M GOD DISTRIBUTION", canvas.width / 2, canvas.height - 50);
      
      setProgress((audio.currentTime / audio.duration) * 100);
      requestAnimationFrame(draw);
    };

    recorder.start();
    audio.play();
    draw();

    audio.onended = () => {
      recorder.stop();
      audioContext.close();
    };
  };

  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-4">
      <div className="flex items-center gap-2 text-indigo-600 mb-2">
        <Shield className="w-5 h-5" />
        <h4 className="font-bold text-sm uppercase tracking-wider">Video Generator (YouTube Music)</h4>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase">Audio Source</label>
          <input type="file" accept="audio/*" onChange={e => setAudioFile(e.target.files?.[0] || null)} className="text-xs w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase">Cover Image</label>
          <input type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] || null)} className="text-xs w-full" />
        </div>
      </div>
      
      <canvas ref={canvasRef} width={1280} height={720} className="hidden" />
      <audio ref={audioRef} className="hidden" />

      {isGenerating ? (
        <div className="space-y-2">
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-center text-xs font-medium text-gray-500">Generating Video... {Math.round(progress)}%</p>
        </div>
      ) : (
        <Button 
          variant="outline" 
          className="w-full text-xs py-2" 
          onClick={generateVideo}
          disabled={!audioFile || !imageFile}
        >
          <Plus className="w-4 h-4" />
          Generate YouTube Video
        </Button>
      )}
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [releases, setReleases] = useState<Release[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [generatedVideoBlob, setGeneratedVideoBlob] = useState<Blob | null>(null);
  const [activeTab, setActiveTab] = useState<'releases' | 'news'>('releases');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);

  // Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const profileRef = doc(db, 'users', u.uid);
        const profileSnap = await getDoc(profileRef);
        if (profileSnap.exists()) {
          setProfile(profileSnap.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            email: u.email || '',
            role: u.email === 'cedit033@gmail.com' ? 'admin' : 'user',
            displayName: u.displayName || ''
          };
          await setDoc(profileRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Fetch Releases
  useEffect(() => {
    if (!user || !profile) return;

    let q;
    if (profile.role === 'admin') {
      q = query(collection(db, 'releases'));
    } else {
      q = query(collection(db, 'releases'), where('userId', '==', user.uid));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Release));
      setReleases(data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    });

    return unsubscribe;
  }, [user, profile]);

  // Fetch Articles
  useEffect(() => {
    const q = query(collection(db, 'articles'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Article));
      setArticles(data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    });
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Login Error:", err);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleNewsletterSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setIsSubscribing(true);
    try {
      await addDoc(collection(db, 'newsletter'), {
        email: newsletterEmail,
        subscribedAt: serverTimestamp()
      });
      alert("Divine! You've been subscribed to the I'm God newsletter.");
      setNewsletterEmail('');
    } catch (err) {
      console.error("Newsletter Error:", err);
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleCreateArticle = async () => {
    if (profile?.role !== 'admin') return;
    const title = window.prompt("Article Title:");
    const content = window.prompt("Article Content (Markdown supported):");
    if (!title || !content) return;

    try {
      await addDoc(collection(db, 'articles'), {
        title,
        content,
        author: user?.displayName || 'Admin',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error("Article Create Error:", err);
    }
  };

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;

    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const artist = formData.get('artist') as string;
    const type = formData.get('type') as 'audio' | 'video';
    const audioFile = formData.get('audio') as File;
    const videoFile = formData.get('video') as File;
    const coverFile = formData.get('cover') as File;

    if (!title || !artist) return;

    setIsUploading(true);
    try {
      let audioUrl = '';
      let videoUrl = '';
      let coverUrl = '';

      // Audio Upload
      if (audioFile && audioFile.size > 0) {
        const audioRef = ref(storage, `releases/${user.uid}/audio/${Date.now()}_${audioFile.name}`);
        await uploadBytes(audioRef, audioFile);
        audioUrl = await getDownloadURL(audioRef);
      }

      // Video Upload (Direct or Generated)
      if (videoFile && videoFile.size > 0) {
        const videoRef = ref(storage, `releases/${user.uid}/video/${Date.now()}_${videoFile.name}`);
        await uploadBytes(videoRef, videoFile);
        videoUrl = await getDownloadURL(videoRef);
      } else if (generatedVideoBlob) {
        const videoRef = ref(storage, `releases/${user.uid}/video/${Date.now()}_generated.webm`);
        await uploadBytes(videoRef, generatedVideoBlob);
        videoUrl = await getDownloadURL(videoRef);
      }

      // Cover Upload
      if (coverFile && coverFile.size > 0) {
        const coverRef = ref(storage, `covers/${user.uid}/${Date.now()}_${coverFile.name}`);
        await uploadBytes(coverRef, coverFile);
        coverUrl = await getDownloadURL(coverRef);
      }

      await addDoc(collection(db, 'releases'), {
        title,
        artist,
        type,
        audioUrl: audioUrl || null,
        videoUrl: videoUrl || null,
        coverUrl: coverUrl || null,
        status: 'pending',
        userId: user.uid,
        createdAt: serverTimestamp(),
        platforms: {
          youtube: false,
          audiomack: false,
          bandcamp: false,
          soundcloud: false,
          vevo: false,
          xite: false,
          pluto: false,
          apple: false
        }
      });

      setShowUploadModal(false);
      setGeneratedVideoBlob(null);
    } catch (err) {
      console.error("Upload Error:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const updateStatus = async (releaseId: string, status: 'distributed' | 'removed', reason?: string) => {
    try {
      const updateData: any = { status };
      if (reason) updateData.violationReason = reason;
      await updateDoc(doc(db, 'releases', releaseId), updateData);
    } catch (err) {
      console.error("Update Status Error:", err);
    }
  };

  const togglePlatform = async (releaseId: string, platform: string, current: boolean) => {
    try {
      await updateDoc(doc(db, 'releases', releaseId), {
        [`platforms.${platform}`]: !current
      });
    } catch (err) {
      console.error("Toggle Platform Error:", err);
    }
  };

  const deleteRelease = async (releaseId: string) => {
    if (window.confirm("Are you sure you want to delete this release?")) {
      try {
        await deleteDoc(doc(db, 'releases', releaseId));
      } catch (err) {
        console.error("Delete Error:", err);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="flex justify-center">
            <div className="p-4 bg-indigo-600 rounded-2xl shadow-xl shadow-indigo-200">
              <Music className="w-12 h-12 text-white" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-gray-900 tracking-tight">I'm God Distribution</h1>
            <p className="text-gray-500">Control your music and videos across the internet. Distribute manually to YouTube, Vevo, Apple Music, and more.</p>
          </div>
          <Button onClick={handleLogin} className="w-full py-4 text-lg shadow-lg">
            Connect with Google
          </Button>
          <div className="pt-8 border-t border-gray-200">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Guidelines & Policy</p>
            <p className="text-sm text-gray-500 mt-2 italic">"Any release containing threats or harmful content will be removed immediately."</p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Music className="w-8 h-8 text-indigo-600" />
            <span className="font-bold text-xl tracking-tight">I'm God</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
              {profile?.role === 'admin' ? <Shield className="w-4 h-4 text-indigo-600" /> : <UserIcon className="w-4 h-4" />}
              <span className="font-medium">{user.displayName}</span>
            </div>
            <Button variant="ghost" onClick={handleLogout} className="text-red-600 hover:bg-red-50">
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="flex gap-8 border-b border-gray-200 mb-8">
          <button 
            onClick={() => setActiveTab('releases')}
            className={`pb-4 text-sm font-bold uppercase tracking-widest transition-all relative ${activeTab === 'releases' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
          >
            Releases
            {activeTab === 'releases' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
          <button 
            onClick={() => setActiveTab('news')}
            className={`pb-4 text-sm font-bold uppercase tracking-widest transition-all relative ${activeTab === 'news' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
          >
            Divine News
            {activeTab === 'news' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
        </div>

        {activeTab === 'releases' ? (
          <>
            {/* Dashboard Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Your Releases</h2>
                <p className="text-gray-500">Manage and track your music and video distribution status.</p>
              </div>
              <Button onClick={() => setShowUploadModal(true)}>
                <Plus className="w-5 h-5" />
                New Release
              </Button>
            </div>

            {/* Release List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence>
                {releases.map((release) => (
                  <motion.div
                    key={release.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                  >
                    <Card className={release.status === 'removed' ? 'opacity-75 grayscale border-red-200' : ''}>
                      <div className="relative aspect-square bg-gray-200">
                        {release.coverUrl ? (
                          <img src={release.coverUrl} alt={release.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            {release.type === 'video' ? <ExternalLink className="w-16 h-16" /> : <Music className="w-16 h-16" />}
                          </div>
                        )}
                        <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                          <StatusBadge status={release.status} />
                          <div className="px-2 py-1 bg-black/50 backdrop-blur-md text-white text-[10px] font-bold rounded-full uppercase tracking-widest">
                            {release.type}
                          </div>
                        </div>
                      </div>
                      <div className="p-5 space-y-4">
                        <div>
                          <h3 className="font-bold text-lg truncate">{release.title}</h3>
                          <p className="text-gray-500 text-sm truncate">{release.artist}</p>
                        </div>

                        {release.status === 'removed' ? (
                          <div className="bg-red-50 p-3 rounded-lg border border-red-100 flex gap-2">
                            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-red-800 uppercase">Policy Violation</p>
                              <p className="text-sm text-red-700">{release.violationReason || 'This release was removed due to a policy violation.'}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Distribution Status</p>
                            <div className="grid grid-cols-2 gap-2">
                              {['youtube', 'audiomack', 'bandcamp', 'soundcloud', 'vevo', 'xite', 'pluto', 'apple'].map((platform) => (
                                <button
                                  key={platform}
                                  onClick={() => togglePlatform(release.id, platform, !!release.platforms?.[platform as keyof typeof release.platforms])}
                                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-medium transition-all border ${
                                    release.platforms?.[platform as keyof typeof release.platforms]
                                      ? 'bg-green-50 border-green-200 text-green-700'
                                      : 'bg-gray-50 border-gray-200 text-gray-400 hover:border-gray-300'
                                  }`}
                                >
                                  {release.platforms?.[platform as keyof typeof release.platforms] ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                  <span className="capitalize">{platform === 'apple' ? 'Apple Music' : platform}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                          <div className="flex gap-2">
                            {(release.audioUrl || release.videoUrl) && (
                              <a href={release.videoUrl || release.audioUrl} target="_blank" rel="noreferrer" className="p-2 text-gray-400 hover:text-indigo-600 transition-colors">
                                <ExternalLink className="w-5 h-5" />
                              </a>
                            )}
                            {profile?.role === 'admin' && release.status !== 'removed' && (
                              <button 
                                onClick={() => {
                                  const reason = window.prompt("Enter violation reason:");
                                  if (reason) updateStatus(release.id, 'removed', reason);
                                }}
                                className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                              >
                                <ShieldAlert className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                          <button onClick={() => deleteRelease(release.id)} className="p-2 text-gray-400 hover:text-red-600 transition-colors">
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
              {releases.length === 0 && (
                <div className="col-span-full py-20 text-center space-y-4">
                  <div className="inline-block p-4 bg-gray-100 rounded-full">
                    <Music className="w-12 h-12 text-gray-300" />
                  </div>
                  <p className="text-gray-500">No releases found. Start by uploading your first track or video!</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-12">
            <div className="flex justify-between items-center">
              <h2 className="text-3xl font-bold tracking-tight">Divine News</h2>
              {profile?.role === 'admin' && (
                <Button onClick={handleCreateArticle}>
                  <Plus className="w-4 h-4" />
                  Write Article
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                {selectedArticle ? (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6"
                  >
                    <button onClick={() => setSelectedArticle(null)} className="text-indigo-600 font-bold text-sm flex items-center gap-1 hover:underline">
                      ← Back to News
                    </button>
                    <div className="space-y-4">
                      <h1 className="text-4xl font-bold text-gray-900 leading-tight">{selectedArticle.title}</h1>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="font-bold text-indigo-600">By {selectedArticle.author}</span>
                        <span>•</span>
                        <span>{new Date(selectedArticle.createdAt?.seconds * 1000).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="prose prose-indigo max-w-none">
                      <Markdown>{selectedArticle.content}</Markdown>
                    </div>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 gap-6">
                    {articles.map((article) => (
                      <motion.div 
                        key={article.id}
                        whileHover={{ y: -4 }}
                        className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                        onClick={() => setSelectedArticle(article)}
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-2">
                            <h3 className="text-xl font-bold group-hover:text-indigo-600 transition-colors">{article.title}</h3>
                            <p className="text-gray-500 line-clamp-2 text-sm">{article.content.replace(/[#*`]/g, '')}</p>
                            <div className="flex items-center gap-4 text-xs text-gray-400 pt-2">
                              <span className="font-bold text-gray-600 uppercase tracking-widest">By {article.author}</span>
                              <span>{new Date(article.createdAt?.seconds * 1000).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                            <ChevronRight className="w-5 h-5" />
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {articles.length === 0 && (
                      <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
                        <Newspaper className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                        <p className="text-gray-500">No news from the heavens yet.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sidebar / Newsletter */}
              <div className="space-y-8">
                <Card className="p-6 bg-indigo-600 text-white border-none shadow-indigo-200 shadow-xl">
                  <div className="space-y-6">
                    <div className="p-3 bg-white/10 rounded-xl w-fit">
                      <Mail className="w-6 h-6" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold">Divine Newsletter</h3>
                      <p className="text-indigo-100 text-sm">Get the latest updates on music distribution, industry secrets, and divine policy changes.</p>
                    </div>
                    <form onSubmit={handleNewsletterSignup} className="space-y-3">
                      <input 
                        type="email" 
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="your@email.com" 
                        className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-indigo-200 outline-none focus:ring-2 focus:ring-white/50 transition-all"
                        required
                      />
                      <button 
                        disabled={isSubscribing}
                        className="w-full py-3 bg-white text-indigo-600 font-bold rounded-xl hover:bg-indigo-50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {isSubscribing ? "Subscribing..." : (
                          <>
                            Subscribe <Send className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </Card>

                <Card className="p-6 space-y-4">
                  <h3 className="font-bold text-sm uppercase tracking-widest text-gray-400">Distribution Policy</h3>
                  <div className="space-y-3">
                    <div className="flex gap-3 items-start">
                      <div className="p-1 bg-green-100 text-green-600 rounded">
                        <CheckCircle className="w-4 h-4" />
                      </div>
                      <p className="text-xs text-gray-600">Manual distribution to YouTube, SoundCloud, and more.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="p-1 bg-red-100 text-red-600 rounded">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <p className="text-xs text-gray-600">Zero tolerance for threatening or harmful content.</p>
                    </div>
                    <div className="flex gap-3 items-start">
                      <div className="p-1 bg-indigo-100 text-indigo-600 rounded">
                        <Shield className="w-4 h-4" />
                      </div>
                      <p className="text-xs text-gray-600">Admin oversight ensures a safe community for all artists.</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Upload Modal */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8 overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-xl font-bold">New Release</h3>
                <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-gray-600">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              
              <div className="p-6 space-y-8 max-h-[80vh] overflow-y-auto">
                {/* Video Generator Tool */}
                <VideoGenerator onGenerated={(blob) => {
                  setGeneratedVideoBlob(blob);
                  alert("Video generated successfully! You can now complete the release form.");
                }} />

                <form onSubmit={handleUpload} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Track/Video Title" name="title" placeholder="e.g. Divine Control" required />
                    <Input label="Artist Name" name="artist" placeholder="e.g. I'm God" required />
                  </div>
                  
                  <Select 
                    label="Release Type" 
                    name="type" 
                    options={[
                      { label: 'Audio Track', value: 'audio' },
                      { label: 'Music Video', value: 'video' }
                    ]} 
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700">Audio File (Required for Audio)</label>
                      <div className="relative">
                        <input type="file" name="audio" accept="audio/*" className="absolute inset-0 opacity-0 cursor-pointer" />
                        <div className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-center text-sm text-gray-500 hover:border-indigo-500 transition-all">
                          <Upload className="w-4 h-4 mx-auto mb-1" />
                          Select Audio
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700">Video File (Required for Video)</label>
                      <div className="relative">
                        <input type="file" name="video" accept="video/*" className="absolute inset-0 opacity-0 cursor-pointer" />
                        <div className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-center text-sm text-gray-500 hover:border-indigo-500 transition-all">
                          <Upload className="w-4 h-4 mx-auto mb-1" />
                          {generatedVideoBlob ? 'Video Generated ✓' : 'Select Video'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700">Cover Art (Recommended)</label>
                    <div className="relative">
                      <input type="file" name="cover" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" />
                      <div className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-center text-sm text-gray-500 hover:border-indigo-500 transition-all">
                        <Upload className="w-4 h-4 mx-auto mb-1" />
                        Select Image
                      </div>
                    </div>
                  </div>

                  <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                    <p className="text-xs text-indigo-700 font-medium">
                      By uploading, you agree to the I'm God Guidelines. Threatening or harmful content will result in immediate removal from YouTube, Vevo, and all other connected platforms.
                    </p>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button variant="secondary" onClick={() => setShowUploadModal(false)} className="flex-1">Cancel</Button>
                    <Button type="submit" disabled={isUploading} className="flex-1">
                      {isUploading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Processing...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          Submit Release
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-4">
          <div className="flex justify-center gap-2 items-center text-gray-400">
            <Music className="w-5 h-5" />
            <span className="font-bold tracking-tighter">I'M GOD DISTRIBUTION</span>
          </div>
          <p className="text-sm text-gray-500">© 2026 Divine Control Systems. All rights reserved.</p>
          <div className="flex justify-center gap-6 text-xs font-bold text-gray-400 uppercase tracking-widest">
            <a href="#" className="hover:text-indigo-600">Privacy</a>
            <a href="#" className="hover:text-indigo-600">Terms</a>
            <a href="#" className="hover:text-indigo-600">Guidelines</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function StatusBadge({ status }: { status: Release['status'] }) {
  const styles: any = {
    pending: "bg-amber-100 text-amber-700 border-amber-200",
    distributed: "bg-green-100 text-green-700 border-green-200",
    removed: "bg-red-100 text-red-700 border-red-200"
  };
  const icons: any = {
    pending: <Clock className="w-3 h-3" />,
    distributed: <CheckCircle className="w-3 h-3" />,
    removed: <ShieldAlert className="w-3 h-3" />
  };
  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${styles[status]}`}>
      {icons[status]}
      {status}
    </div>
  );
}
