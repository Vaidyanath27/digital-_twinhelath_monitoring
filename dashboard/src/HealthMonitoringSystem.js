// import React, { useState } from 'react';
// import { Heart, Activity, TrendingUp, Lock, Mail, User, Eye, EyeOff, AlertCircle } from 'lucide-react';

// const HealthMonitoringSystem = () => {
//   const [page, setPage] = useState('getting-started');
//   const [showPassword, setShowPassword] = useState(false);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState('');
//   const [formData, setFormData] = useState({
//     email: '',
//     password: '',
//     name: '',
//     confirmPassword: ''
//   });

//   // Update this with your Flask backend URL
//   const API_URL = 'http://localhost:5000/api';

//   const handleInputChange = (e) => {
//     setFormData({ ...formData, [e.target.name]: e.target.value });
//     setError('');
//   };

//   const handleLogin = async () => {
//     setLoading(true);
//     setError('');

//     try {
//       const response = await fetch(`${API_URL}/login`, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//           email: formData.email,
//           password: formData.password
//         })
//       });

//       const data = await response.json();

//       if (response.ok) {
//         // Store token in localStorage
//         localStorage.setItem('token', data.token);
//         localStorage.setItem('user', JSON.stringify(data.user));
        
//         alert('Login successful! Redirecting to dashboard...');
//         // Redirect to dashboard
//         // window.location.href = '/dashboard';
//         setPage('dashboard');
//       } else {
//         setError(data.message || 'Login failed. Please check your credentials.');
//       }
//     } catch (err) {
//       setError('Connection error. Please check if the server is running.');
//       console.error('Login error:', err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleSignup = async () => {
//     if (formData.password !== formData.confirmPassword) {
//       setError('Passwords do not match!');
//       return;
//     }

//     if (formData.password.length < 6) {
//       setError('Password must be at least 6 characters long');
//       return;
//     }

//     setLoading(true);
//     setError('');

//     try {
//       const response = await fetch(`${API_URL}/signup`, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//           name: formData.name,
//           email: formData.email,
//           password: formData.password
//         })
//       });

//       const data = await response.json();

//       if (response.ok) {
//         // Store token in localStorage
//         localStorage.setItem('token', data.token);
//         localStorage.setItem('user', JSON.stringify(data.user));
        
//         alert('Signup successful! Redirecting to dashboard...');
//         // Redirect to dashboard
//         // window.location.href = '/dashboard';
//         setPage('dashboard');
//       } else {
//         setError(data.message || 'Signup failed. Please try again.');
//       }
//     } catch (err) {
//       setError('Connection error. Please check if the server is running.');
//       console.error('Signup error:', err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Getting Started Page
//   const GettingStarted = () => (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
//       <div className="max-w-4xl w-full text-center">
//         <div className="mb-8 flex justify-center">
//           <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 rounded-full">
//             <Activity className="w-16 h-16 text-white" />
//           </div>
//         </div>
        
//         <h1 className="text-5xl font-bold text-gray-900 mb-4">
//           Health Monitoring System
//         </h1>
//         <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto">
//           Track your health metrics, monitor vitals, and stay on top of your wellness journey with our comprehensive platform
//         </p>

//         <div className="grid md:grid-cols-3 gap-6 mb-12">
//           <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
//             <div className="bg-blue-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <Heart className="w-6 h-6 text-blue-600" />
//             </div>
//             <h3 className="text-lg font-semibold mb-2">Real-time Monitoring</h3>
//             <p className="text-gray-600 text-sm">Track your vital signs and health metrics in real-time</p>
//           </div>

//           <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
//             <div className="bg-purple-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <TrendingUp className="w-6 h-6 text-purple-600" />
//             </div>
//             <h3 className="text-lg font-semibold mb-2">Analytics & Insights</h3>
//             <p className="text-gray-600 text-sm">Get detailed insights about your health trends</p>
//           </div>

//           <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
//             <div className="bg-green-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <Lock className="w-6 h-6 text-green-600" />
//             </div>
//             <h3 className="text-lg font-semibold mb-2">Secure & Private</h3>
//             <p className="text-gray-600 text-sm">Your health data is encrypted and secure</p>
//           </div>
//         </div>

//         <div className="flex gap-4 justify-center">
//           <button
//             onClick={() => setPage('login')}
//             className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
//           >
//             Get Started
//           </button>
//           <button
//             onClick={() => setPage('signup')}
//             className="px-8 py-3 bg-white text-gray-700 rounded-lg font-semibold border-2 border-gray-200 hover:border-blue-600 transition-all"
//           >
//             Create Account
//           </button>
//         </div>
//       </div>
//     </div>
//   );

//   // Login Page
//   const Login = () => (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
//       <div className="max-w-md w-full">
//         <div className="bg-white rounded-2xl shadow-xl p-8">
//           <div className="text-center mb-8">
//             <div className="bg-gradient-to-r from-blue-600 to-purple-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
//               <Activity className="w-8 h-8 text-white" />
//             </div>
//             <h2 className="text-3xl font-bold text-gray-900">Welcome Back</h2>
//             <p className="text-gray-600 mt-2">Sign in to your account</p>
//           </div>

//           {error && (
//             <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
//               <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
//               <p className="text-sm text-red-800">{error}</p>
//             </div>
//           )}

//           <div className="space-y-6">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Email Address
//               </label>
//               <div className="relative">
//                 <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type="email"
//                   name="email"
//                   value={formData.email}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="you@example.com"
//                   disabled={loading}
//                 />
//               </div>
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Password
//               </label>
//               <div className="relative">
//                 <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type={showPassword ? 'text' : 'password'}
//                   name="password"
//                   value={formData.password}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="••••••••"
//                   disabled={loading}
//                 />
//                 <button
//                   type="button"
//                   onClick={() => setShowPassword(!showPassword)}
//                   className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
//                   disabled={loading}
//                 >
//                   {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
//                 </button>
//               </div>
//             </div>

//             <div className="flex items-center justify-between">
//               <label className="flex items-center">
//                 <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" disabled={loading} />
//                 <span className="ml-2 text-sm text-gray-600">Remember me</span>
//               </label>
//               <button className="text-sm text-blue-600 hover:text-blue-700" disabled={loading}>
//                 Forgot password?
//               </button>
//             </div>

//             <button
//               onClick={handleLogin}
//               disabled={loading || !formData.email || !formData.password}
//               className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               {loading ? 'Signing in...' : 'Sign In'}
//             </button>
//           </div>

//           <div className="mt-6 text-center">
//             <p className="text-gray-600">
//               Don't have an account?{' '}
//               <button
//                 onClick={() => {
//                   setPage('signup');
//                   setError('');
//                   setFormData({ email: '', password: '', name: '', confirmPassword: '' });
//                 }}
//                 className="text-blue-600 hover:text-blue-700 font-semibold"
//                 disabled={loading}
//               >
//                 Sign up
//               </button>
//             </p>
//           </div>

//           <button
//             onClick={() => {
//               setPage('getting-started');
//               setError('');
//               setFormData({ email: '', password: '', name: '', confirmPassword: '' });
//             }}
//             className="mt-4 text-sm text-gray-500 hover:text-gray-700 w-full"
//             disabled={loading}
//           >
//             ← Back to home
//           </button>
//         </div>
//       </div>
//     </div>
//   );

//   // Signup Page
//   const Signup = () => (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
//       <div className="max-w-md w-full">
//         <div className="bg-white rounded-2xl shadow-xl p-8">
//           <div className="text-center mb-8">
//             <div className="bg-gradient-to-r from-blue-600 to-purple-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
//               <Activity className="w-8 h-8 text-white" />
//             </div>
//             <h2 className="text-3xl font-bold text-gray-900">Create Account</h2>
//             <p className="text-gray-600 mt-2">Start your health journey today</p>
//           </div>

//           {error && (
//             <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
//               <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
//               <p className="text-sm text-red-800">{error}</p>
//             </div>
//           )}

//           <div className="space-y-5">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Full Name
//               </label>
//               <div className="relative">
//                 <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type="text"
//                   name="name"
//                   value={formData.name}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="John Doe"
//                   disabled={loading}
//                 />
//               </div>
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Email Address
//               </label>
//               <div className="relative">
//                 <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type="email"
//                   name="email"
//                   value={formData.email}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="you@example.com"
//                   disabled={loading}
//                 />
//               </div>
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Password
//               </label>
//               <div className="relative">
//                 <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type={showPassword ? 'text' : 'password'}
//                   name="password"
//                   value={formData.password}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="••••••••"
//                   disabled={loading}
//                 />
//                 <button
//                   type="button"
//                   onClick={() => setShowPassword(!showPassword)}
//                   className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
//                   disabled={loading}
//                 >
//                   {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
//                 </button>
//               </div>
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Confirm Password
//               </label>
//               <div className="relative">
//                 <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                 <input
//                   type={showPassword ? 'text' : 'password'}
//                   name="confirmPassword"
//                   value={formData.confirmPassword}
//                   onChange={handleInputChange}
//                   className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="••••••••"
//                   disabled={loading}
//                 />
//               </div>
//             </div>

//             <div className="flex items-start">
//               <input type="checkbox" className="w-4 h-4 text-blue-600 rounded mt-1" disabled={loading} />
//               <span className="ml-2 text-sm text-gray-600">
//                 I agree to the{' '}
//                 <button className="text-blue-600 hover:text-blue-700" disabled={loading}>
//                   Terms of Service
//                 </button>{' '}
//                 and{' '}
//                 <button className="text-blue-600 hover:text-blue-700" disabled={loading}>
//                   Privacy Policy
//                 </button>
//               </span>
//             </div>

//             <button
//               onClick={handleSignup}
//               disabled={loading || !formData.name || !formData.email || !formData.password || !formData.confirmPassword}
//               className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               {loading ? 'Creating Account...' : 'Create Account'}
//             </button>
//           </div>

//           <div className="mt-6 text-center">
//             <p className="text-gray-600">
//               Already have an account?{' '}
//               <button
//                 onClick={() => {
//                   setPage('login');
//                   setError('');
//                   setFormData({ email: '', password: '', name: '', confirmPassword: '' });
//                 }}
//                 className="text-blue-600 hover:text-blue-700 font-semibold"
//                 disabled={loading}
//               >
//                 Sign in
//               </button>
//             </p>
//           </div>

//           <button
//             onClick={() => {
//               setPage('getting-started');
//               setError('');
//               setFormData({ email: '', password: '', name: '', confirmPassword: '' });
//             }}
//             className="mt-4 text-sm text-gray-500 hover:text-gray-700 w-full"
//             disabled={loading}
//           >
//             ← Back to home
//           </button>
//         </div>
//       </div>
//     </div>
//   );

//   // Placeholder Dashboard
//   const Dashboard = () => (
//     <div className="min-h-screen bg-gray-50 p-8">
//       <div className="max-w-6xl mx-auto">
//         <h1 className="text-3xl font-bold text-gray-900 mb-4">Dashboard</h1>
//         <p className="text-gray-600">Welcome to your Health Monitoring Dashboard!</p>
//         <p className="text-sm text-gray-500 mt-4">Replace this with your actual Dashboard.js component</p>
//       </div>
//     </div>
//   );

//   return (
//     <div>
//       {page === 'getting-started' && <GettingStarted />}
//       {page === 'login' && <Login />}
//       {page === 'signup' && <Signup />}
//       {page === 'dashboard' && <Dashboard />}
//     </div>
//   );
// };

// export default HealthMonitoringSystem;

import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  Activity,
  TrendingUp,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle
} from 'lucide-react';

//  REAL DASHBOARD
import Dashboard from './Dashboard';

// 🔥 Firebase Auth
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail // 🛠️ ANTIGRAVITY ADDED: For forgot password reset email
} from 'firebase/auth';
import { getDatabase, ref, set } from 'firebase/database';

/* ================= FIREBASE CONFIG ================= */
const firebaseConfig = {
  apiKey: "AIzaSyDlSTD06TO1qAj3cty3zMC3jK6tBb6FjwQ",
  authDomain: "my-health-project-60e96.firebaseapp.com",
  databaseURL: "https://my-health-project-60e96-default-rtdb.firebaseio.com",
  projectId: "my-health-project-60e96",
  storageBucket: "my-health-project-60e96.firebasestorage.app",
  messagingSenderId: "984600858558",
  appId: "1:984600858558:web:08fba92a48432bfa1e33ef"
};

// 🔥 Init Firebase Auth (once)
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const database = getDatabase(firebaseApp);

const HealthMonitoringSystem = () => {
  const [page, setPage] = useState('getting-started');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: ''
  });

  /* ================= STEP 8E: AUTO LOGIN CHECK ================= */
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setPage('dashboard');
      }
    });

    return () => unsubscribe();
  }, []);

  const handleInputBlur = (e) => {
    const { name, value } = e.target;
    // Prevent spaces in email (optional, but emails shouldn't have spaces)
    if (name === 'email' && value.includes(' ')) return;
    setFormData({ ...formData, [name]: value });
    setError('');  // Clear error on blur
    console.log(`Input updated on blur: ${name} = ${value}`);  // Debugging
  };

  /* ================= LOGIN (Firebase Auth) ================= */
  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      );
      setPage('dashboard'); // ✅ SUCCESS
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ================= FORGOT PASSWORD (Firebase Auth) ================= */
  // 🛠️ ANTIGRAVITY ADDED: Triggers a Firebase password reset email for the current email in form
  const handleForgotPassword = async () => {
    if (!formData.email) {
      setError('Please enter your email address first to reset your password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, formData.email);
      alert('Password reset email sent! Please check your inbox.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ================= SIGNUP (Firebase Auth) ================= */
  const handleSignup = async () => {
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match!');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 🔐 Create user in Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      );

      // 👤 Get logged-in user
      const user = userCredential.user;

      // 💾 Save user profile in Firebase Realtime Database
      await set(ref(database, 'users/' + user.uid + '/profile'), {
  name: formData.name,
  email: user.email,
  createdAt: new Date().toISOString()
});


      // ✅ Redirect to dashboard
      setPage('dashboard');

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };



  /* ================= GETTING STARTED ================= */
  const GettingStarted = () => (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full text-center">
        <div className="mb-8 flex justify-center">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 rounded-full">
            <Activity className="w-16 h-16 text-white" />
          </div>
        </div>

        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Health Monitoring System
        </h1>

        <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto">
          Track your health metrics, monitor vitals, and stay on top of your wellness journey
        </p>

        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Feature icon={<Heart className="text-blue-600" />} title="Real-time Monitoring" />
          <Feature icon={<TrendingUp className="text-purple-600" />} title="Analytics & Insights" />
          <Feature icon={<Lock className="text-green-600" />} title="Secure & Private" />
        </div>

        <div className="flex gap-4 justify-center">
          <button
            type="button"
            onClick={() => setPage('login')}
            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold"
          >
            Get Started
          </button>

          <button
            type="button"
            onClick={() => setPage('signup')}
            className="px-8 py-3 bg-white border rounded-lg font-semibold"
          >
            Create Account
          </button>
        </div>
      </div>
    </div>
  );

  /* ================= LOGIN PAGE ================= */
  // 🛠️ ANTIGRAVITY ADDED: Styled Login view to look highly modern & added forgot password link
  const Login = () => (
    <AuthLayout title="Welcome Back">
      <Input icon={<Mail className="w-5 h-5" />} name="email" placeholder="Email Address" />
      <div className="space-y-1.5">
        <PasswordInput 
          name="password" 
          placeholder="Password" 
          defaultValue={formData.password}
          onBlur={handleInputBlur}
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="text-xs text-blue-600 hover:text-blue-700 hover:underline transition-colors font-medium"
          >
            Forgot Password?
          </button>
        </div>
      </div>
      <button 
        type="button" 
        onClick={handleLogin} 
        className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform active:scale-[0.98] disabled:opacity-50"
        disabled={loading}
      >
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
      <SwitchText
        text="Don't have an account?"
        action="Sign up"
        onClick={() => setPage('signup')}
      />
    </AuthLayout>
  );

  /* ================= SIGNUP PAGE ================= */
  // 🛠️ ANTIGRAVITY ADDED: Styled Signup view to match premium aesthetic & use PasswordInput with independent eye toggles
  const Signup = () => (
    <AuthLayout title="Create Account">
      <Input icon={<User className="w-5 h-5" />} name="name" placeholder="Full Name" />
      <Input icon={<Mail className="w-5 h-5" />} name="email" placeholder="Email Address" />
      <PasswordInput 
        name="password" 
        placeholder="Password" 
        defaultValue={formData.password}
        onBlur={handleInputBlur}
      />
      <PasswordInput 
        name="confirmPassword" 
        placeholder="Confirm Password" 
        defaultValue={formData.confirmPassword}
        onBlur={handleInputBlur}
      />
      <button 
        type="button" 
        onClick={handleSignup} 
        className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform active:scale-[0.98] disabled:opacity-50"
        disabled={loading}
      >
        {loading ? 'Creating Account...' : 'Create Account'}
      </button>
      <SwitchText
        text="Already have an account?"
        action="Sign in"
        onClick={() => setPage('login')}
      />
    </AuthLayout>
  );

  /* ================= COMMON UI ================= */
  // 🛠️ ANTIGRAVITY ADDED: Enhanced layout to be a stunning glassmorphic card on a rich animated-looking gradient with floating glow blobs
  const AuthLayout = ({ title, children }) => (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-purple-50/40 to-blue-50/50 p-4 relative overflow-hidden">
      {/* Glow shapes in background */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-blue-300/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-purple-300/10 blur-3xl pointer-events-none" />

      <div className="bg-white/80 backdrop-blur-xl p-8 sm:p-10 rounded-3xl shadow-[0_20px_50px_rgba(79,70,229,0.1)] border border-white/60 w-full max-w-md transition-all duration-300 hover:shadow-indigo-100/50">
        <div className="flex justify-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200 transform rotate-3 hover:rotate-12 transition-all duration-300">
            <Activity className="w-7 h-7 text-white" />
          </div>
        </div>
        
        <h2 className="text-3xl font-extrabold text-center mb-2 bg-gradient-to-r from-gray-900 via-indigo-950 to-gray-800 bg-clip-text text-transparent tracking-tight">{title}</h2>
        <p className="text-center text-xs text-gray-400 font-semibold uppercase tracking-widest mb-8">Digital Twin Vitals</p>
        
        {error && (
          <div className="mb-6 p-3 bg-red-50/80 border border-red-100 rounded-xl flex items-center gap-2">
            <AlertCircle className="text-red-500 shrink-0" size={16} />
            <span className="text-red-700 text-xs font-semibold">{error}</span>
          </div>
        )}
        <div className="space-y-4">{children}</div>
        
        <div className="text-center mt-8 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setPage('getting-started')}
            className="text-xs text-gray-400 hover:text-indigo-600 transition-colors font-semibold flex items-center justify-center gap-1.5 mx-auto"
          >
            ← Back to home
          </button>
        </div>
      </div>
    </div>
  );

  const Input = ({ icon, name, placeholder, type = 'text' }) => (
    <div className="relative group">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 pointer-events-none transition-colors flex items-center justify-center">{icon}</span>
      <input
        type={type}
        name={name}
        defaultValue={formData[name]}  // Uncontrolled: Use defaultValue instead of value
        onBlur={handleInputBlur}  // Update state on blur
        placeholder={placeholder}
        className="pl-10 w-full border border-gray-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/50 rounded-xl p-3.5 outline-none transition-all duration-300 bg-gray-50/50 hover:bg-white text-gray-800 placeholder-gray-400 font-medium text-sm"
        onFocus={() => console.log(`Focused on: ${name}`)}  // Debugging
      />
    </div>
  );

  // 🛠️ ANTIGRAVITY ADDED: Self-contained PasswordInput component that manages its local show/hide visibility state
  const PasswordInput = ({ name = "password", placeholder = "Password", defaultValue, onBlur }) => {
    const [localShow, setLocalShow] = useState(false);
    return (
      <div className="relative group">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 pointer-events-none transition-colors w-5 h-5 flex items-center justify-center" />
        <input
          type={localShow ? 'text' : 'password'}
          name={name}
          defaultValue={defaultValue}
          onBlur={onBlur}
          placeholder={placeholder}
          className="pl-10 pr-10 w-full border border-gray-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/50 rounded-xl p-3.5 outline-none transition-all duration-300 bg-gray-50/50 hover:bg-white text-gray-800 placeholder-gray-400 font-medium text-sm"
          onFocus={() => console.log(`Focused on: ${name}`)}  // Debugging
        />
        <button
          type="button"
          onClick={() => setLocalShow(!localShow)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-indigo-500 transition-colors flex items-center justify-center"
        >
          {localShow ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
    );
  };

  const SwitchText = ({ text, action, onClick }) => (
    <p className="text-center text-xs text-gray-500 mt-4">
      {text}{' '}
      <button
        type="button"
        onClick={onClick}
        className="text-indigo-600 hover:text-indigo-700 font-bold transition-colors"
      >
        {action}
      </button>
    </p>
  );

  const Feature = ({ icon, title }) => (
    <div className="bg-white p-6 rounded-xl shadow-lg">
      <div className="w-12 h-12 mx-auto mb-4 flex items-center justify-center bg-blue-100 rounded-lg">
        {icon}
      </div>
      <h3 className="font-semibold">{title}</h3>
    </div>
  );

  /* ================= FINAL RENDER ================= */
  return (
    <>
      {page === 'getting-started' && <GettingStarted />}
      {page === 'login' && <Login />}
      {page === 'signup' && <Signup />}
      {page === 'dashboard' && <Dashboard />}
    </>
  );
};

export default HealthMonitoringSystem;
export { auth, database };
