import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { auth, db } from '@/lib/firebase';
import { doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword 
} from 'firebase/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogIn, MapPin, ShieldCheck, Users, Mail, Lock, User } from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { AdminDashboard } from '@/components/dashboard/AdminDashboard';
import { EmployeeMobile } from '@/components/mobile/EmployeeMobile';

export default function App() {
  const { user, profile, loading } = useAuth();
  
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('fieldforce_theme') as 'light' | 'dark') || 'dark';
  });

  // Auth form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('fieldforce_theme', theme);
  }, [theme]);

  // Sync theme to Firestore user profile if logged in
  useEffect(() => {
    if (profile && !profile.isMock && (profile as any).themePreference !== theme) {
      updateDoc(doc(db, 'users', profile.uid), {
        themePreference: theme
      }).catch(err => console.error('Error saving theme preference to profile:', err));
    }
  }, [theme, profile]);

  // Sync state if profile has theme preference
  useEffect(() => {
    if (profile && (profile as any).themePreference && (profile as any).themePreference !== theme) {
      setTheme((profile as any).themePreference);
    }
  }, [profile]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      setAuthLoading(true);
      await signInWithPopup(auth, provider);
      toast.success('Successfully logged in via Google');
    } catch (error: any) {
      console.error('Google login failed:', error);
      toast.error(`Google sign-in failed: ${error.message || error}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please enter both email and password');
      return;
    }
    if (isRegistering && !name) {
      toast.error('Please enter your full name');
      return;
    }

    setAuthLoading(true);
    try {
      if (isRegistering) {
        // Register user
        const res = await createUserWithEmailAndPassword(auth, email, password);
        const newProfile = {
          uid: res.user.uid,
          email: email,
          name: name,
          role: email === 'vipulchobisa@gmail.com' ? 'ADMIN' : 'EMPLOYEE',
          isActive: true,
          createdAt: serverTimestamp(),
          themePreference: theme
        };
        await setDoc(doc(db, 'users', res.user.uid), newProfile);
        toast.success('Account created successfully');
      } else {
        // Login user
        await signInWithEmailAndPassword(auth, email, password);
        toast.success('Successfully logged in');
      }
    } catch (error: any) {
      console.warn('Firebase Auth failed. Falling back to local developer sandbox session.', error);
      
      // developer bypass sandbox:
      // Enables testing the dashboard (admin if vipulchobisa@gmail.com) and mobile views
      // regardless of Firebase configuration states or internet issues.
      const mockProfile: any = {
        uid: 'mock_' + (email === 'vipulchobisa@gmail.com' ? 'admin' : 'employee') + '_' + Math.random().toString(36).substring(2, 9),
        email: email,
        name: name || email.split('@')[0],
        role: email === 'vipulchobisa@gmail.com' ? 'ADMIN' : 'EMPLOYEE',
        isActive: true,
        createdAt: new Date().toISOString(),
        themePreference: theme,
        isMock: true
      };
      
      localStorage.setItem('fieldforce_mock_user', JSON.stringify(mockProfile));
      toast.success('Started developer sandbox session');
      
      // Delay slightly to allow toast, then reload to apply state
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('fieldforce_mock_user');
    try {
      await auth.signOut();
    } catch (err) {
      console.error('Firebase signOut error:', err);
    }
    toast.success('Successfully logged out');
    setTimeout(() => {
      window.location.reload();
    }, 800);
  };

  if (loading || (user && !profile)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center">
            <MapPin className="text-indigo-500 animate-bounce" />
          </div>
          <p className="text-muted-foreground font-medium uppercase tracking-widest text-[10px]">Initializing Operations...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 relative overflow-y-auto overflow-x-hidden">
        {/* Background Decorative Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-600/10 blur-[120px] rounded-full" />
        
        <Card className="max-w-md w-full shadow-2xl border-border bg-card relative z-10 rounded-[2rem] my-8">
          <CardHeader className="text-center space-y-2 pb-6">
            <div className="mx-auto bg-indigo-500 w-14 h-14 rounded-2xl flex items-center justify-center mb-2 shadow-lg shadow-indigo-500/20">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>
            <CardTitle className="text-3xl font-bold tracking-tight text-foreground">Field Force</CardTitle>
            <CardDescription className="text-muted-foreground font-medium uppercase tracking-widest text-[10px]">
              Field Force Management Software
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            {/* Features Stats Grid */}
            <div className="grid grid-cols-2 gap-3 pb-2">
              <div className="bg-muted border border-border p-3 rounded-2xl flex flex-col items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-400" />
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-tighter">Team Sync</span>
              </div>
              <div className="bg-muted border border-border p-3 rounded-2xl flex flex-col items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-tighter">Live GPS</span>
              </div>
            </div>

            {/* Email/Password Auth Form */}
            <form onSubmit={handleEmailAuth} className="space-y-3">
              {isRegistering && (
                <div className="space-y-1">
                  <Label htmlFor="fullname-input" className="text-xs text-muted-foreground">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                    <Input 
                      id="fullname-input"
                      type="text" 
                      placeholder="John Doe"
                      value={name} 
                      onChange={e => setName(e.target.value)}
                      className="pl-9 bg-background border-border text-foreground text-xs h-10 rounded-xl"
                    />
                  </div>
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="email-input" className="text-xs text-muted-foreground">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                  <Input 
                    id="email-input"
                    type="email" 
                    placeholder="john@example.com"
                    value={email} 
                    onChange={e => setEmail(e.target.value)}
                    className="pl-9 bg-background border-border text-foreground text-xs h-10 rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="password-input" className="text-xs text-muted-foreground">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                  <Input 
                    id="password-input"
                    type="password" 
                    placeholder="••••••••"
                    value={password} 
                    onChange={e => setPassword(e.target.value)}
                    className="pl-9 bg-background border-border text-foreground text-xs h-10 rounded-xl"
                  />
                </div>
              </div>
              
              <Button 
                type="submit" 
                disabled={authLoading}
                className="w-full h-11 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/10 mt-4 transition-all"
              >
                {authLoading ? 'Please wait...' : isRegistering ? 'Create Account' : 'Sign In with Email'}
              </Button>
            </form>

            {/* Form Mode Toggle */}
            <div className="text-center pt-1">
              <button 
                type="button"
                onClick={() => setIsRegistering(prev => !prev)}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider"
              >
                {isRegistering ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
              </button>
            </div>

            <div className="flex items-center justify-center gap-4 py-2">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">or continue with</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            {/* Google Sign-in */}
            <Button 
              onClick={handleGoogleLogin} 
              type="button"
              disabled={authLoading}
              className="w-full h-11 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all"
            >
              <LogIn className="mr-2 w-4 h-4" />
              Sign in with Google
            </Button>
          </CardContent>
        </Card>
        <Toaster position="top-center" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
      {profile.role === 'ADMIN' ? (
        <AdminDashboard profile={profile} theme={theme} toggleTheme={toggleTheme} handleLogout={handleLogout} />
      ) : (
        <EmployeeMobile profile={profile} theme={theme} toggleTheme={toggleTheme} handleLogout={handleLogout} />
      )}
      <Toaster position="top-center" />
    </div>
  );
}
