import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Zap, MessageSquare, BarChart3, ArrowRight, Download, CheckCircle2 } from 'lucide-react'

export default function LandingPage() {
  const navigate = useNavigate()
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showInstallBtn, setShowInstallBtn] = useState(false)

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setShowInstallBtn(true)
    });

    window.addEventListener('appinstalled', () => {
      setShowInstallBtn(false)
      setDeferredPrompt(null)
      console.log('PWA was installed')
    });
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
      setShowInstallBtn(false)
    }
  };

  return (
    <div className="bg-white text-slate-900 font-sans selection:bg-emerald-100">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/50 to-white pt-16 pb-20 lg:pt-24 lg:pb-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold mb-6 animate-fade-in">
              <Zap size={14}/> Fast, Simple & Secure
            </div>
            <h1 className="text-5xl lg:text-7xl font-black tracking-tight text-slate-900 mb-6 leading-[1.1]">
              Dairy Management <span className="text-emerald-600">Smarter</span>
            </h1>
            <p className="text-lg lg:text-xl text-slate-600 mb-10 leading-relaxed">
              Automate milk collection, track payments, and send WhatsApp reminders effortlessly. Built for the modern dairy business.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button 
                onClick={() => navigate('/app')}
                className="w-full sm:w-auto px-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg shadow-xl shadow-emerald-200 hover:bg-emerald-700 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                Open App <ArrowRight size={20}/>
              </button>
              {showInstallBtn && (
                <button 
                  onClick={handleInstallClick}
                  className="w-full sm:w-auto px-8 py-4 bg-white text-slate-700 border-2 border-slate-100 rounded-2xl font-bold text-lg hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                >
                  <Download size={20}/> Install on Mobile
                </button>
              )}
            </div>
          </div>
        </div>
        
        {/* Background Decor */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-[600px] h-[600px] bg-emerald-100/30 rounded-full blur-3xl -z-10"></div>
        <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-[400px] h-[400px] bg-emerald-100/20 rounded-full blur-3xl -z-10"></div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Everything you need</h2>
            <p className="text-slate-500 max-w-xl mx-auto">Stop using registers and paper. Modernize your dairy with our all-in-one solution.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { title: 'Fast Daily Entry', desc: 'One-click entry for milk collection and deliveries.', icon: Zap, color: 'bg-emerald-50 text-emerald-600' },
              { title: 'Payment Ledger', desc: 'Full tracking of pending dues and payment history.', icon: BarChart3, color: 'bg-blue-50 text-blue-600' },
              { title: 'WhatsApp Reminders', desc: 'Send polite automated reminders to consumers.', icon: MessageSquare, color: 'bg-indigo-50 text-indigo-600' },
              { title: 'Multi-User Access', desc: 'Create accounts for your staff with secure controls.', icon: ShieldCheck, color: 'bg-rose-50 text-rose-600' },
            ].map((f, i) => (
              <div key={i} className="p-8 rounded-3xl border border-slate-100 hover:border-emerald-100 hover:shadow-xl hover:shadow-emerald-50/50 transition-all group">
                <div className={`${f.color} w-12 h-12 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <f.icon size={24} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">{f.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* App Screenshots */}
      <section className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="w-full lg:w-1/2">
              <h2 className="text-4xl font-black text-slate-900 mb-6 tracking-tight">Powerful Dashboard</h2>
              <p className="text-lg text-slate-600 mb-8 leading-relaxed italic">
                Get a bird's eye view of your business. Monitor revenue, collections, and pending dues in real-time.
              </p>
              <div className="space-y-4">
                {['Real-time statistics', 'Product performance', 'Recent activity feed', 'Quick Action buttons'].map((t, i) => (
                   <div key={i} className="flex items-center gap-3 font-bold text-slate-700">
                      <CheckCircle2 size={20} className="text-emerald-500"/> {t}
                   </div>
                ))}
              </div>
            </div>
            <div className="w-full lg:w-1/2">
              <div className="relative">
                 <img 
                   src="/images/dashboard_demo.png" 
                   alt="App Dashboard" 
                   className="rounded-3xl shadow-2xl border-4 border-white w-full max-w-sm mx-auto transform -rotate-2 hover:rotate-0 transition-all duration-500"
                   loading="lazy"
                 />
                 <div className="absolute -bottom-6 -right-6 hidden sm:block">
                   <img 
                     src="/images/entry_demo.png" 
                     alt="Entry Flow" 
                     className="rounded-3xl shadow-2xl border-4 border-white w-48 rotate-3 hover:rotate-0 transition-all duration-500"
                     loading="lazy"
                   />
                 </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 bg-white border-t border-slate-100">
         <div className="max-w-7xl mx-auto px-4 text-center">
            <h2 className="text-3xl font-bold mb-12">How it works</h2>
            <div className="flex flex-col md:flex-row justify-center items-center gap-12">
               {[
                 { step: '01', title: 'Add Entry', desc: 'Record daily milk collection or sale' },
                 { step: '02', title: 'Track Ledger', desc: 'System calculates balance automatically' },
                 { step: '03', title: 'Get Paid', desc: 'Send reminders and collect payments' }
               ].map((s, i) => (
                 <div key={i} className="max-w-[200px] relative">
                    <div className="text-6xl font-black text-slate-100 absolute -top-10 left-1/2 -translate-x-1/2 -z-10">{s.step}</div>
                    <h4 className="font-bold text-slate-800 mb-2">{s.title}</h4>
                    <p className="text-xs text-slate-500">{s.desc}</p>
                 </div>
               ))}
            </div>
         </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto bg-emerald-600 rounded-[2.5rem] p-12 text-center text-white relative overflow-hidden shadow-2xl shadow-emerald-200">
           <h2 className="text-4xl font-black mb-6">Built for growth</h2>
           <p className="text-emerald-100 text-lg mb-10 max-w-md mx-auto">Start managing your dairy business smarter today. It's free to get started.</p>
           <button 
             onClick={() => navigate('/app')}
             className="bg-white text-emerald-600 px-10 py-4 rounded-2xl font-black text-lg hover:bg-emerald-50 active:scale-95 transition-all shadow-lg"
           >
             Get Started Now
           </button>
           
           <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full translate-x-1/2 -translate-y-1/2"></div>
           <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full -translate-x-1/2 translate-y-1/2"></div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm font-medium mb-2">Version 2.0 • Produced with ❤️</p>
          <div className="text-slate-900 font-bold mb-4">Built by <span className="text-emerald-600">Vivek</span></div>
          <p className="text-slate-500 text-xs">Contact: <a href="mailto:mivivek05@gmail.com" className="hover:text-emerald-600 transition-colors">mivivek05@gmail.com</a></p>
          <p className="text-slate-300 text-[10px] mt-8 uppercase tracking-widest">© 2026 Dairy Management. All Rights Reserved.</p>
        </div>
      </footer>
    </div>
  )
}
