// ===== MASTER DATA + USERS + LOGIN =====
const MASTER_CATEGORIES = {
  "Customers": [
    { id:'acct', label:'Account Types', items: [{d:'Cash'},{d:'Credit'},{d:'Pre-Pay'}] },
    { id:'cust', label:'Customer Types', items: [{d:'Repeat Customer'},{d:'Home Owner'},{d:'Warranty Claim'},{d:'New Customer'}] },
    { id:'cstat', label:'Customer Status', items: [{d:'Active'},{d:'Dormant'},{d:'Archived'}] }
  ],
  "Sales": [
    { id:'tgt', label:'Sales Target Types', items: [{d:'Monthly'},{d:'Quarterly'},{d:'Annual'}] },
    { id:'logo', label:'Quote Logos', items: [{d:'ManaGEM Default'},{d:'ManaGEM Premier'},{d:'ManaGEM Light'}] },
    { id:'area', label:'Areas', items: [{d:'Sandton'},{d:'Cape Town'},{d:'Johannesburg'},{d:'Pretoria'},{d:'Mpumalanga'},{d:'Western Cape'}] },
    { id:'src', label:'Sources', items: [{d:'Website'},{d:'Referral'},{d:'Walk-in'},{d:'Repeat'}] }
  ],
  "Projects": [
    { id:'pst', label:'Project Stages', items: [{d:'Scheduled'},{d:'In Progress'},{d:'Completed'},{d:'Delayed'}] },
    { id:'dept', label:'Departments', items: [{d:'Waterproofing'},{d:'Pool'},{d:'Roofing'}] }
  ],
  "Factory": [
    { id:'bt', label:'Build Types', items: [{d:'Custom'},{d:'Stock'},{d:'Prototype'}] },
    { id:'fdept', label:'Factory Departments', items: [{d:'Waterproofing'},{d:'Pool'}] }
  ],
  "Stock": [
    { id:'stt', label:'Store Types', items: [{d:'Hardware'},{d:'Site Container'},{d:'Vehicle'}] },
    { id:'sup', label:'Suppliers', items: [{d:'Duraseal Supplies'},{d:'Bondex Adhesives'},{d:'Hydroguard'},{d:'Formsteel'},{d:"Buildline Depot"}] }
  ]
};

const MasterData = () => {
  const [active, setActive] = React.useState('cust');
  let activeCat = null;
  Object.values(MASTER_CATEGORIES).forEach(arr => arr.forEach(c => { if (c.id === active) activeCat = c; }));

  return (
    <>
      <PageHeader title="Master Data" sub="System reference tables and lookup values"/>
      <div className="md-grid" style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16, alignItems: 'flex-start' }}>
        <div className="card" style={{ padding: '8px 0' }}>
          {Object.entries(MASTER_CATEGORIES).map(([group, cats]) => (
            <div key={group} style={{ marginBottom: 6 }}>
              <div style={{ padding: '8px 14px 4px', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--slate-500)' }}>{group}</div>
              {cats.map(c => (
                <button key={c.id}
                  onClick={() => setActive(c.id)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', textAlign: 'left',
                    padding: '8px 14px',
                    borderLeft: active === c.id ? '3px solid var(--sky)' : '3px solid transparent',
                    background: active === c.id ? 'var(--sky-50)' : 'transparent',
                    fontSize: 13, fontWeight: active === c.id ? 600 : 400,
                    color: active === c.id ? 'var(--text)' : 'var(--slate-700)'
                  }}>
                  <span>{c.label}</span>
                  <span style={{ fontSize: 11, padding: '0 6px', background: 'var(--slate-100)', borderRadius: 999, color: 'var(--slate-600)' }}>{c.items.length}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-hd">
            <h3>{activeCat?.label}</h3>
            <button className="btn btn-primary btn-sm"><Icon name="plus" size={12}/> Add New</button>
          </div>
          <table className="data">
            <thead><tr><th>Description</th><th style={{width:120, textAlign:'right'}}>Actions</th></tr></thead>
            <tbody>
              {activeCat?.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.d}</td>
                  <td style={{textAlign:'right'}}>
                    <button className="row-actions-btn" style={{opacity:1}}><Icon name="pencil" size={13}/></button>
                    <button className="row-actions-btn" style={{opacity:1, color:'var(--red)'}}><Icon name="trash" size={13}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <style>{`@media(max-width:900px){ .md-grid{ grid-template-columns:1fr !important; } }`}</style>
    </>
  );
};

// ===== USERS =====
const USERS = [
  { fn:"Liam", ln:"Botha", username:"lbotha", email:"liam@managem.co.za", role:"Admin", login:"Today at 09:14", active:true },
  { fn:"Kagiso", ln:"Dube", username:"kdube", email:"kagiso@managem.co.za", role:"Manager", login:"Today at 08:45", active:true },
  { fn:"Zanele", ln:"Ndlovu", username:"zndlovu", email:"zanele@managem.co.za", role:"Sales Rep", login:"2 hours ago", active:true },
  { fn:"Johan", ln:"Venter", username:"jventer", email:"johan@managem.co.za", role:"Sales Rep", login:"Yesterday at 16:22", active:true },
  { fn:"Sizwe", ln:"Mthembu", username:"smthembu", email:"sizwe@managem.co.za", role:"Viewer", login:"3 days ago", active:true },
  { fn:"Bongani", ln:"Zulu", username:"bzulu", email:"bongani@managem.co.za", role:"Viewer", login:"Today at 07:30", active:true },
  { fn:"Priya", ln:"Govender", username:"pgovender", email:"priya@managem.co.za", role:"Sales Rep", login:"3 weeks ago", active:false },
  { fn:"Gareth", ln:"Fourie", username:"gfourie", email:"gareth@managem.co.za", role:"Manager", login:"Last login: never", active:false }
];

const Users = () => {
  const [drawer, setDrawer] = React.useState(null);
  const roleVar = { Admin:'purple', Manager:'sky', 'Sales Rep':'emerald', Viewer:'slate' };
  return (
    <>
      <PageHeader title="Users" sub="8 users · 6 active"
        actions={<button className="btn btn-primary" onClick={() => setDrawer({ mode:'invite' })}><Icon name="mail" size={14}/> Invite User</button>}/>
      <FilterToolbar
        chips={[{label:'Role',value:'All'},{label:'Status',value:'All'}]}
        onChipRemove={()=>{}} exports={false}/>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead><tr>
              <th>User</th><th>Email</th><th>Role</th><th>Last Login</th><th>Status</th><th style={{width:40}}></th>
            </tr></thead>
            <tbody>
              {USERS.map(u => (
                <tr key={u.username} className={!u.active?'muted':''}>
                  <td data-label="User" className="full">
                    <div className="av-row">
                      <Avatar name={u.fn+' '+u.ln} size={28}/>
                      <div>
                        <div style={{fontWeight:600}}>{u.fn} {u.ln}</div>
                        <div style={{fontSize:11.5, color:'var(--slate-500)'}}>@{u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Email" className="cell-mono" style={{fontSize:12, color:'var(--slate-600)'}}>{u.email}</td>
                  <td data-label="Role"><Badge variant={roleVar[u.role]}>{u.role}</Badge></td>
                  <td data-label="Login" style={{color:'var(--slate-600)', fontSize:12}}>{u.login}</td>
                  <td data-label="Status">
                    <span style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12.5}}>
                      <span style={{width:8,height:8,borderRadius:'50%',background:u.active?'var(--emerald)':'var(--slate-300)'}}/>
                      {u.active?'Active':'Inactive'}
                    </span>
                  </td>
                  <td className="actions">
                    <RowMenu items={[
                      { icon:'pencil', label:'Edit User', onClick: () => setDrawer({ mode:'edit', user:u }) },
                      { icon:'key', label:'Reset Password' },
                      { icon:'refresh', label: u.active?'Deactivate':'Reactivate' },
                      { divider:true },
                      { icon:'trash', label:'Delete', danger:true }
                    ]}/>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Drawer open={!!drawer} onClose={() => setDrawer(null)}
        title={drawer?.mode === 'edit' ? 'Edit User' : 'Invite New User'}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setDrawer(null)}>Cancel</button>
          <button className="btn btn-primary">{drawer?.mode==='edit'?'Save Changes':<><Icon name="send" size={14}/> Send Invite</>}</button>
        </>}>
        <div className="field-row">
          <div className="field"><label>First Name</label><input defaultValue={drawer?.user?.fn||''}/></div>
          <div className="field"><label>Last Name</label><input defaultValue={drawer?.user?.ln||''}/></div>
        </div>
        <div className="field"><label>Email</label><input type="email" defaultValue={drawer?.user?.email||''}/></div>
        <div className="field"><label>Role</label>
          <select defaultValue={drawer?.user?.role||'Sales Rep'}>
            <option>Admin</option><option>Manager</option><option>Sales Rep</option><option>Viewer</option>
          </select>
        </div>
        {drawer?.mode==='edit' ? (
          <>
            <div className="field" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <label style={{margin:0}}>Active</label><Toggle on={drawer?.user?.active}/>
            </div>
            <button className="btn btn-secondary"><Icon name="key" size={14}/> Reset Password</button>
          </>
        ) : (
          <div className="field" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
            <label style={{margin:0}}>Send invitation email</label><Toggle on={true}/>
          </div>
        )}
      </Drawer>
    </>
  );
};

// ===== LOGIN (separate page) =====
// The same log-in screen as the website's login.html: brand panel with flowing lines
// and a customer quote, form on white. Accounts are the ones the site's account pages
// keep (assets/js/prototype-api.js), plus the demo account demo / demo1234.
const MGL_CSS = ".mgl{/* brand */\n  --navy-950:#070B15; --navy-900:#0B1222; --navy-800:#0F172A; --navy-700:#162036; --navy-600:#1E2A44;\n  --teal-300:#5EEAD4; --teal-400:#2DD4BF; --teal-500:#14B8A6; --teal-600:#0D9488; --gem:#00BFA6;\n  --sky-400:#38BDF8; --sky-500:#0EA5E9; --sky-600:#0284C7;\n  /* neutrals */\n  --white:#FFFFFF; --bg:#F6F8FB; --surface:#FFFFFF; --sunk:#EEF2F7; --line:#E2E8F0; --line-strong:#CBD5E1;\n  --ink:#0F172A; --ink-2:#334155; --muted:#5B6B82; --muted-2:#8593A8;\n  /* semantic */\n  --good:#0E9F6E; --good-bg:#E3F6EE; --warn:#B45309; --warn-bg:#FEF3C7; --bad:#DC2626; --bad-bg:#FEE2E2;\n  /* dark-surface text */\n  --on-dark:#F1F5F9; --on-dark-muted:#A7B3C6; --on-dark-line:rgba(255,255,255,.10);\n  /* type */\n  --f-sans:\"Outfit\",system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;\n  --f-mono:\"IBM Plex Mono\",ui-monospace,SFMono-Regular,Menlo,monospace;\n  /* scale */\n  --wrap:1600px; --gutter:clamp(18px,4vw,64px);\n  --r-sm:10px; --r:16px; --r-lg:24px; --r-xl:32px;\n  --shadow-sm:0 1px 2px rgba(15,23,42,.06),0 1px 3px rgba(15,23,42,.05);\n  --shadow:0 10px 30px -12px rgba(15,23,42,.18),0 2px 6px rgba(15,23,42,.06);\n  --shadow-lg:0 30px 60px -24px rgba(7,11,21,.45),0 8px 20px -10px rgba(7,11,21,.25);\n  --ease:cubic-bezier(.2,.7,.2,1); --t-fast:160ms; --t:260ms; --t-slow:600ms;\n  /* the hero's light band, sampled from the approved reference: steel blue to white */\n  --grad-sky:linear-gradient(180deg,#416173 0%,#5D8094 10%,#6C91A6 20%,#729CB0 30%,#93B4C6 40%,#D5E2E7 50%,#F6F8FA 60%,#FFFFFF 70%);\n  /* strong coloured gradients: the card surface (features and the FAQ contact tile) and the Inside ManaGEM band */\n  --grad-card:linear-gradient(160deg,#0B1222 0%,#0E3350 38%,#0F5F70 72%,#13907F 100%);\n  --grad-band:linear-gradient(180deg,#0B1222 0%,#0D3350 28%,#126C7C 52%,#9ED3D6 78%,#FFFFFF 100%);;font-family:var(--f-sans);font-size:16px;color:var(--ink);-webkit-font-smoothing:antialiased}\n.mgl *{box-sizing:border-box}.mgl h1,.mgl p,.mgl figure{margin:0}.mgl h1{font-weight:600;color:var(--ink);line-height:1.15}\n.mgl a:focus-visible,.mgl button:focus-visible{outline:3px solid var(--sky-500);outline-offset:2px}\n.mgl input{font-family:inherit}\n.mgl .auth-paths svg *{vector-effect:none}\n\n.auth{display:grid;min-height:100vh;min-height:100dvh}\n.mgl .auth-art{display:none}\n@media (min-width:1024px){\n  .mgl.auth{grid-template-columns:1fr 1fr}\n  .mgl .auth-art{position:sticky;top:0;display:flex;flex-direction:column;height:100vh;height:100dvh;padding:40px clamp(32px,4vw,56px);overflow:hidden;background:var(--grad-card);color:var(--on-dark)}\n  .mgl .auth-logo{display:none!important}\n}\n.mgl .auth-art::after{content:\"\";position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,11,21,0) 45%,rgba(7,11,21,.55) 100%);pointer-events:none}\n.mgl .auth-brand{position:relative;z-index:2;align-self:flex-start;border-radius:8px}\n.mgl .auth-art :focus-visible{outline-color:var(--teal-300)}\n.mgl .auth-paths{position:absolute;inset:0;pointer-events:none;isolation:isolate;contain:strict}\n.mgl .auth-paths svg{position:absolute;inset:0;width:100%;height:100%;color:var(--teal-300)}\n.mgl .auth-paths path{stroke:currentColor;stroke-dasharray:1 1}\n@media (prefers-reduced-motion:no-preference){.mgl .auth-paths path{animation:auth-path var(--d) linear infinite;animation-delay:var(--dl)}}\n@keyframes auth-path{0%{stroke-dashoffset:1;stroke-opacity:0}15%,85%{stroke-opacity:var(--o)}100%{stroke-dashoffset:-1;stroke-opacity:0}}\n.mgl .auth-quote{position:relative;z-index:2;margin:auto 0 0;max-width:34rem}\n.mgl .auth-quote blockquote{margin:0}\n.mgl .auth-quote p{font-size:clamp(20px,1.7vw,24px);font-weight:500;line-height:1.45;letter-spacing:-.01em;color:#fff}\n.mgl .auth-quote figcaption{margin-top:16px;font-size:14.5px;font-weight:600;color:var(--on-dark)}\n.mgl .auth-quote figcaption span{display:block;margin-top:2px;font-family:var(--f-mono);font-size:13px;font-weight:400;color:var(--on-dark-muted)}\n\n.mgl .auth-main{position:relative;display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;padding:84px var(--gutter) 24px;background:radial-gradient(60% 45% at 100% 0%,rgba(20,184,166,.09),transparent 70%),var(--white)}\n.mgl .auth-home{position:absolute;top:22px;left:clamp(12px,2vw,24px);display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:0 14px 0 8px;border-radius:999px;font-size:15px;font-weight:600;color:var(--ink-2);text-decoration:none;transition:background var(--t-fast) var(--ease),color var(--t-fast) var(--ease)}\n.mgl .auth-home svg{width:18px;height:18px}\n.mgl .auth-home:hover{background:var(--sunk);color:var(--ink)}\n.mgl .auth-center{flex:1;display:grid;place-items:center;width:100%}\n.mgl .auth-card{width:100%;max-width:400px;display:grid;gap:22px}\n.mgl .auth-logo{justify-self:start;border-radius:8px}\n.mgl .auth-head{display:grid;gap:8px}\n.mgl .auth-head h1{font-size:clamp(28px,3vw,34px);letter-spacing:-.025em}\n.mgl .auth-head p{color:var(--muted);font-size:16px;line-height:1.5}\n.mgl .auth-form{display:grid;gap:16px}\n.mgl .auth-field{display:grid;gap:6px}\n.mgl .auth-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:inherit}\n@media (max-width:480px){.mgl .auth-pair{grid-template-columns:1fr}}\n.mgl .auth-select select{width:100%;min-height:50px;padding:10px 40px 10px 14px;border-radius:12px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:16px;appearance:none;cursor:pointer;background-image:linear-gradient(45deg,transparent 50%,var(--muted-2) 50%),linear-gradient(135deg,var(--muted-2) 50%,transparent 50%);background-position:calc(100% - 20px) 22px,calc(100% - 14px) 22px;background-size:6px 6px;background-repeat:no-repeat}\n.mgl .auth-select select:focus{outline:none;border-color:var(--sky-500);box-shadow:0 0 0 4px rgba(14,165,233,.15)}\n.mgl .auth-field label{font-size:14px;font-weight:600;color:var(--ink-2)}\n.mgl .auth-input{position:relative;display:flex;align-items:center}\n.mgl .auth-input>svg{position:absolute;left:14px;width:18px;height:18px;color:var(--muted-2);pointer-events:none}\n.mgl .auth-input input{width:100%;min-height:50px;padding:10px 14px 10px 44px;border-radius:12px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:16px;transition:border-color var(--t-fast),box-shadow var(--t-fast)}\n.mgl .auth-input input[type=\"password\"],.mgl .auth-input input[name=\"password\"]{padding-right:52px}\n.mgl .auth-input input:hover{border-color:var(--line-strong)}\n.mgl .auth-input input:focus{outline:none;border-color:var(--sky-500);box-shadow:0 0 0 4px rgba(14,165,233,.15)}\n.mgl .auth-input input[aria-invalid=\"true\"]{border-color:var(--bad)}\n.mgl .auth-input input[aria-invalid=\"true\"]:focus{box-shadow:0 0 0 4px rgba(220,38,38,.12)}\n.mgl .auth-reveal{position:absolute;right:5px;display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-radius:9px;background:transparent;color:var(--muted);cursor:pointer;transition:background var(--t-fast),color var(--t-fast)}\n.mgl .auth-reveal:hover{background:var(--sunk);color:var(--ink)}\n.mgl .auth-reveal svg{width:19px;height:19px}\n.mgl .auth-reveal .i-hide,.mgl .auth-reveal[aria-pressed=\"true\"] .i-show{display:none}\n.mgl .auth-reveal[aria-pressed=\"true\"] .i-hide{display:block}\n.mgl .auth-err{font-size:13.5px;font-weight:500;color:var(--bad)}\n.mgl .auth-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px}\n.mgl .auth-check{position:relative;display:inline-flex;align-items:center;gap:10px;min-height:44px;font-size:15px;color:var(--ink-2);cursor:pointer;user-select:none}\n.mgl .auth-check input{position:absolute;left:0;width:20px;height:20px;margin:0;opacity:0;cursor:pointer}\n.mgl .auth-box{display:grid;place-items:center;width:20px;height:20px;flex:none;border:1.5px solid var(--line-strong);border-radius:6px;background:#fff;color:var(--navy-900);transition:background var(--t-fast),border-color var(--t-fast)}\n.mgl .auth-box svg{width:14px;height:14px;opacity:0;transition:opacity var(--t-fast)}\n.mgl .auth-check:hover .auth-box{border-color:var(--ink-2)}\n.mgl .auth-check input:checked+.auth-box{background:var(--gem);border-color:var(--gem)}\n.mgl .auth-check input:checked+.auth-box svg{opacity:1}\n.mgl .auth-check input:focus-visible+.auth-box{outline:3px solid var(--sky-500);outline-offset:2px}\n.mgl .auth-link{display:inline-flex;align-items:center;min-height:44px;font-size:15px;font-weight:600;color:#0F766E;text-decoration:none;border-radius:6px}\n.mgl .auth-link:hover{text-decoration:underline;text-underline-offset:3px}\n.mgl .auth-form .mgl-btn{margin-top:4px}\n.mgl .auth-form .mgl-btn[disabled]{opacity:.7;cursor:progress;transform:none}\n.mgl .auth-status{font-size:14px;color:var(--muted);text-align:center}\n.mgl .auth-status:empty{display:none}\n.mgl .auth-status.err{color:var(--bad)}\n.mgl .auth-divider{display:flex;align-items:center;gap:14px;color:var(--muted);font-size:12.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}\n.mgl .auth-divider::before,.mgl .auth-divider::after{content:\"\";flex:1;border-top:1px solid var(--line)}\n.mgl .auth-signup{margin-top:-6px;text-align:center;color:var(--muted);font-size:15px}\n.mgl .auth-signup .auth-link{min-height:0}\n.mgl .auth-hint{margin:0;padding:12px 14px;border-radius:12px;background:var(--sunk);color:var(--muted);font-size:14px;line-height:1.5;text-align:center}\n.mgl .auth-hint b{color:var(--ink);font-family:var(--f-mono);font-weight:600}\n.mgl .auth-foot{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px 22px;margin-top:40px;padding-bottom:env(safe-area-inset-bottom);font-size:14px;color:var(--muted)}\n.mgl .auth-foot a{display:inline-flex;align-items:center;min-height:40px;color:var(--ink-2);text-decoration:none;border-radius:6px}\n.mgl .auth-foot a:hover{color:var(--ink);text-decoration:underline;text-underline-offset:3px}\n@media (max-width:420px){.mgl .auth-main{padding-top:76px}.mgl .auth-foot span{flex-basis:100%;text-align:center}}\n\n.mgl .auth-alert{display:grid;gap:2px;padding:12px 14px 12px 16px;border-radius:12px;border:1px solid;border-left-width:4px;font-size:14.5px;line-height:1.5}\n.mgl .auth-alert:focus{outline:none}\n.mgl .auth-alert b{font-weight:600}\n.mgl .auth-alert a,.mgl .auth-err a{color:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px}\n.mgl .auth-alert.err{background:var(--bad-bg);border-color:#FCA5A5;border-left-color:var(--bad);color:#991B1B}\n.mgl .auth-alert.info{background:#E0F2FE;border-color:#BAE6FD;border-left-color:var(--sky-600);color:#075985}\n.mgl .auth-alert.ok{background:var(--good-bg);border-color:#A7F3D0;border-left-color:var(--good);color:#065F46}\n.mgl .auth-offline{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;background:var(--warn-bg);color:#78350F;font-size:14.5px;line-height:1.5}\n.mgl .auth-offline svg{width:18px;height:18px;flex:none;margin-top:2px}\n.mgl .auth-offline b{font-weight:600}\n.mgl .auth-step,.mgl .auth-view{display:grid;gap:22px}\n.mgl .auth-view:focus{outline:none}\n.mgl .auth-badge{display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:#CCFBF1;color:#0F766E}\n.mgl .auth-badge svg{width:28px;height:28px}\n.mgl .auth-badge-ok{background:var(--good-bg);color:var(--good)}\n.mgl .auth-badge-warn{background:var(--warn-bg);color:var(--warn)}\n.mgl .auth-head b{color:var(--ink);font-weight:600;word-break:break-all}\n.mgl .auth-tips{margin:0;padding:14px 16px 14px 34px;border-radius:12px;background:var(--bg);color:var(--ink-2);font-size:14.5px;line-height:1.55;display:grid;gap:6px}\n.mgl .auth-reqs{list-style:none;margin:-6px 0 0;padding:0;display:grid;gap:4px;font-size:14px;color:var(--muted)}\n.mgl .auth-reqs li{display:flex;align-items:center;gap:8px}\n.mgl .auth-reqs svg{width:16px;height:16px;padding:2px;border-radius:50%;background:var(--sunk);color:transparent;transition:background var(--t-fast),color var(--t-fast)}\n.mgl .auth-reqs li.met{color:#047857}\n.mgl .auth-reqs li.met svg{background:var(--good);color:#fff}\n.mgl .auth-back{justify-self:center;display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:0 12px 0 6px;border-radius:999px;font-size:15px;font-weight:600;color:var(--ink-2);text-decoration:none}\n.mgl .auth-back svg{width:18px;height:18px}\n.mgl .auth-back:hover{background:var(--sunk);color:var(--ink)}\n.mgl .auth-textbtn{min-height:44px;padding:0 6px;border:0;border-radius:6px;background:none;font:inherit;font-size:15px;font-weight:600;color:#0F766E;cursor:pointer}\n.mgl .auth-textbtn:hover{text-decoration:underline;text-underline-offset:3px}\n\n\n.mgl .mgl-btn{--bg:var(--ink);--fg:#fff;--bd:transparent;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 22px;border-radius:999px;border:1.5px solid var(--bd);background:var(--bg);color:var(--fg);font-weight:600;font-size:16px;line-height:1;text-decoration:none;cursor:pointer;white-space:nowrap;transition:background var(--t-fast) var(--ease),color var(--t-fast) var(--ease),border-color var(--t-fast) var(--ease),transform var(--t-fast) var(--ease),box-shadow var(--t-fast) var(--ease);-webkit-tap-highlight-color:transparent;touch-action:manipulation}\n.mgl .mgl-btn:hover{transform:translateY(-1px)}\n.mgl .mgl-btn:active{transform:translateY(0)}\n.mgl .mgl-btn svg{width:18px;height:18px;flex:none}\n.mgl .mgl-btn-primary{--bg:var(--gem);--fg:var(--navy-900);box-shadow:0 8px 24px -10px rgba(0,191,166,.7)}\n.mgl .mgl-btn-primary:hover{--bg:var(--teal-400)}\n.mgl .mgl-btn-outline{--bg:transparent;--fg:var(--ink);--bd:var(--line-strong)}\n.mgl .mgl-btn-outline:hover{--bd:var(--ink)}\n.mgl .mgl-btn-lg{min-height:54px;padding:0 26px;font-size:17px}\n.mgl .mgl-btn-block{width:100%}";
const MGL_PATHS = "<svg viewBox=\"0 0 696 316\" fill=\"none\" preserveAspectRatio=\"xMidYMid slice\" focusable=\"false\"> <path d=\"M-380 -189C-380 -189 -312 216 152 343C616 470 684 875 684 875\" pathLength=\"1\" stroke-width=\"0.5\" stroke-opacity=\"0.060\" style=\"--o:0.060;--d:20s;--dl:-0s\"/> <path d=\"M-375 -195C-375 -195 -307 210 147 337C611 464 679 869 679 869\" pathLength=\"1\" stroke-width=\"0.53\" stroke-opacity=\"0.078\" style=\"--o:0.078;--d:22s;--dl:-0.7s\"/> <path d=\"M-370 -201C-370 -201 -302 204 142 331C606 458 674 863 674 863\" pathLength=\"1\" stroke-width=\"0.56\" stroke-opacity=\"0.096\" style=\"--o:0.096;--d:24s;--dl:-1.4s\"/> <path d=\"M-365 -207C-365 -207 -297 198 137 325C601 452 669 857 669 857\" pathLength=\"1\" stroke-width=\"0.59\" stroke-opacity=\"0.114\" style=\"--o:0.114;--d:26s;--dl:-2.1s\"/> <path d=\"M-360 -213C-360 -213 -292 192 132 319C596 446 664 851 664 851\" pathLength=\"1\" stroke-width=\"0.62\" stroke-opacity=\"0.132\" style=\"--o:0.132;--d:28s;--dl:-2.8s\"/> <path d=\"M-355 -219C-355 -219 -287 186 127 313C591 440 659 845 659 845\" pathLength=\"1\" stroke-width=\"0.65\" stroke-opacity=\"0.150\" style=\"--o:0.150;--d:30s;--dl:-3.5s\"/> <path d=\"M-350 -225C-350 -225 -282 180 122 307C586 434 654 839 654 839\" pathLength=\"1\" stroke-width=\"0.68\" stroke-opacity=\"0.168\" style=\"--o:0.168;--d:20s;--dl:-4.2s\"/> <path d=\"M-345 -231C-345 -231 -277 174 117 301C581 428 649 833 649 833\" pathLength=\"1\" stroke-width=\"0.71\" stroke-opacity=\"0.186\" style=\"--o:0.186;--d:22s;--dl:-4.9s\"/> <path d=\"M-340 -237C-340 -237 -272 168 112 295C576 422 644 827 644 827\" pathLength=\"1\" stroke-width=\"0.74\" stroke-opacity=\"0.204\" style=\"--o:0.204;--d:24s;--dl:-5.6s\"/> <path d=\"M-335 -243C-335 -243 -267 162 107 289C571 416 639 821 639 821\" pathLength=\"1\" stroke-width=\"0.77\" stroke-opacity=\"0.222\" style=\"--o:0.222;--d:26s;--dl:-6.3s\"/> <path d=\"M-330 -249C-330 -249 -262 156 102 283C566 410 634 815 634 815\" pathLength=\"1\" stroke-width=\"0.8\" stroke-opacity=\"0.240\" style=\"--o:0.240;--d:28s;--dl:-7s\"/> <path d=\"M-325 -255C-325 -255 -257 150 97 277C561 404 629 809 629 809\" pathLength=\"1\" stroke-width=\"0.83\" stroke-opacity=\"0.258\" style=\"--o:0.258;--d:30s;--dl:-7.7s\"/> <path d=\"M-320 -261C-320 -261 -252 144 92 271C556 398 624 803 624 803\" pathLength=\"1\" stroke-width=\"0.86\" stroke-opacity=\"0.276\" style=\"--o:0.276;--d:20s;--dl:-8.4s\"/> <path d=\"M-315 -267C-315 -267 -247 138 87 265C551 392 619 797 619 797\" pathLength=\"1\" stroke-width=\"0.89\" stroke-opacity=\"0.294\" style=\"--o:0.294;--d:22s;--dl:-9.1s\"/> <path d=\"M-310 -273C-310 -273 -242 132 82 259C546 386 614 791 614 791\" pathLength=\"1\" stroke-width=\"0.92\" stroke-opacity=\"0.312\" style=\"--o:0.312;--d:24s;--dl:-9.8s\"/> <path d=\"M-305 -279C-305 -279 -237 126 77 253C541 380 609 785 609 785\" pathLength=\"1\" stroke-width=\"0.95\" stroke-opacity=\"0.330\" style=\"--o:0.330;--d:26s;--dl:-10.5s\"/> <path d=\"M-300 -285C-300 -285 -232 120 72 247C536 374 604 779 604 779\" pathLength=\"1\" stroke-width=\"0.98\" stroke-opacity=\"0.348\" style=\"--o:0.348;--d:28s;--dl:-11.2s\"/> <path d=\"M-295 -291C-295 -291 -227 114 67 241C531 368 599 773 599 773\" pathLength=\"1\" stroke-width=\"1.01\" stroke-opacity=\"0.366\" style=\"--o:0.366;--d:30s;--dl:-11.9s\"/> <path d=\"M-290 -297C-290 -297 -222 108 62 235C526 362 594 767 594 767\" pathLength=\"1\" stroke-width=\"1.04\" stroke-opacity=\"0.384\" style=\"--o:0.384;--d:20s;--dl:-12.6s\"/> <path d=\"M-285 -303C-285 -303 -217 102 57 229C521 356 589 761 589 761\" pathLength=\"1\" stroke-width=\"1.07\" stroke-opacity=\"0.402\" style=\"--o:0.402;--d:22s;--dl:-13.3s\"/> <path d=\"M-280 -309C-280 -309 -212 96 52 223C516 350 584 755 584 755\" pathLength=\"1\" stroke-width=\"1.1\" stroke-opacity=\"0.420\" style=\"--o:0.420;--d:24s;--dl:-14s\"/> <path d=\"M-275 -315C-275 -315 -207 90 47 217C511 344 579 749 579 749\" pathLength=\"1\" stroke-width=\"1.13\" stroke-opacity=\"0.438\" style=\"--o:0.438;--d:26s;--dl:-14.7s\"/> <path d=\"M-270 -321C-270 -321 -202 84 42 211C506 338 574 743 574 743\" pathLength=\"1\" stroke-width=\"1.16\" stroke-opacity=\"0.456\" style=\"--o:0.456;--d:28s;--dl:-15.4s\"/> <path d=\"M-265 -327C-265 -327 -197 78 37 205C501 332 569 737 569 737\" pathLength=\"1\" stroke-width=\"1.19\" stroke-opacity=\"0.474\" style=\"--o:0.474;--d:30s;--dl:-16.1s\"/> <path d=\"M-260 -333C-260 -333 -192 72 32 199C496 326 564 731 564 731\" pathLength=\"1\" stroke-width=\"1.22\" stroke-opacity=\"0.492\" style=\"--o:0.492;--d:20s;--dl:-16.8s\"/> <path d=\"M-255 -339C-255 -339 -187 66 27 193C491 320 559 725 559 725\" pathLength=\"1\" stroke-width=\"1.25\" stroke-opacity=\"0.510\" style=\"--o:0.510;--d:22s;--dl:-17.5s\"/> <path d=\"M-250 -345C-250 -345 -182 60 22 187C486 314 554 719 554 719\" pathLength=\"1\" stroke-width=\"1.28\" stroke-opacity=\"0.528\" style=\"--o:0.528;--d:24s;--dl:-18.2s\"/> <path d=\"M-245 -351C-245 -351 -177 54 17 181C481 308 549 713 549 713\" pathLength=\"1\" stroke-width=\"1.31\" stroke-opacity=\"0.546\" style=\"--o:0.546;--d:26s;--dl:-18.9s\"/> <path d=\"M-240 -357C-240 -357 -172 48 12 175C476 302 544 707 544 707\" pathLength=\"1\" stroke-width=\"1.34\" stroke-opacity=\"0.564\" style=\"--o:0.564;--d:28s;--dl:-19.6s\"/> <path d=\"M-235 -363C-235 -363 -167 42 7 169C471 296 539 701 539 701\" pathLength=\"1\" stroke-width=\"1.37\" stroke-opacity=\"0.582\" style=\"--o:0.582;--d:30s;--dl:-20.3s\"/> <path d=\"M-230 -369C-230 -369 -162 36 2 163C466 290 534 695 534 695\" pathLength=\"1\" stroke-width=\"1.4\" stroke-opacity=\"0.600\" style=\"--o:0.600;--d:20s;--dl:-21s\"/> <path d=\"M-225 -375C-225 -375 -157 30 -3 157C461 284 529 689 529 689\" pathLength=\"1\" stroke-width=\"1.43\" stroke-opacity=\"0.618\" style=\"--o:0.618;--d:22s;--dl:-21.7s\"/> <path d=\"M-220 -381C-220 -381 -152 24 -8 151C456 278 524 683 524 683\" pathLength=\"1\" stroke-width=\"1.46\" stroke-opacity=\"0.636\" style=\"--o:0.636;--d:24s;--dl:-22.4s\"/> <path d=\"M-215 -387C-215 -387 -147 18 -13 145C451 272 519 677 519 677\" pathLength=\"1\" stroke-width=\"1.49\" stroke-opacity=\"0.654\" style=\"--o:0.654;--d:26s;--dl:-23.1s\"/> <path d=\"M-210 -393C-210 -393 -142 12 -18 139C446 266 514 671 514 671\" pathLength=\"1\" stroke-width=\"1.52\" stroke-opacity=\"0.672\" style=\"--o:0.672;--d:28s;--dl:-23.8s\"/> <path d=\"M-205 -399C-205 -399 -137 6 -23 133C441 260 509 665 509 665\" pathLength=\"1\" stroke-width=\"1.55\" stroke-opacity=\"0.690\" style=\"--o:0.690;--d:30s;--dl:-24.5s\"/> </svg> <svg viewBox=\"0 0 696 316\" fill=\"none\" preserveAspectRatio=\"xMidYMid slice\" focusable=\"false\"> <path d=\"M-380 -189C-380 -189 -312 216 152 343C616 470 684 875 684 875\" pathLength=\"1\" stroke-width=\"0.5\" stroke-opacity=\"0.060\" style=\"--o:0.060;--d:20s;--dl:-0s\"/> <path d=\"M-385 -195C-385 -195 -317 210 157 337C621 464 689 869 689 869\" pathLength=\"1\" stroke-width=\"0.53\" stroke-opacity=\"0.078\" style=\"--o:0.078;--d:22s;--dl:-0.7s\"/> <path d=\"M-390 -201C-390 -201 -322 204 162 331C626 458 694 863 694 863\" pathLength=\"1\" stroke-width=\"0.56\" stroke-opacity=\"0.096\" style=\"--o:0.096;--d:24s;--dl:-1.4s\"/> <path d=\"M-395 -207C-395 -207 -327 198 167 325C631 452 699 857 699 857\" pathLength=\"1\" stroke-width=\"0.59\" stroke-opacity=\"0.114\" style=\"--o:0.114;--d:26s;--dl:-2.1s\"/> <path d=\"M-400 -213C-400 -213 -332 192 172 319C636 446 704 851 704 851\" pathLength=\"1\" stroke-width=\"0.62\" stroke-opacity=\"0.132\" style=\"--o:0.132;--d:28s;--dl:-2.8s\"/> <path d=\"M-405 -219C-405 -219 -337 186 177 313C641 440 709 845 709 845\" pathLength=\"1\" stroke-width=\"0.65\" stroke-opacity=\"0.150\" style=\"--o:0.150;--d:30s;--dl:-3.5s\"/> <path d=\"M-410 -225C-410 -225 -342 180 182 307C646 434 714 839 714 839\" pathLength=\"1\" stroke-width=\"0.68\" stroke-opacity=\"0.168\" style=\"--o:0.168;--d:20s;--dl:-4.2s\"/> <path d=\"M-415 -231C-415 -231 -347 174 187 301C651 428 719 833 719 833\" pathLength=\"1\" stroke-width=\"0.71\" stroke-opacity=\"0.186\" style=\"--o:0.186;--d:22s;--dl:-4.9s\"/> <path d=\"M-420 -237C-420 -237 -352 168 192 295C656 422 724 827 724 827\" pathLength=\"1\" stroke-width=\"0.74\" stroke-opacity=\"0.204\" style=\"--o:0.204;--d:24s;--dl:-5.6s\"/> <path d=\"M-425 -243C-425 -243 -357 162 197 289C661 416 729 821 729 821\" pathLength=\"1\" stroke-width=\"0.77\" stroke-opacity=\"0.222\" style=\"--o:0.222;--d:26s;--dl:-6.3s\"/> <path d=\"M-430 -249C-430 -249 -362 156 202 283C666 410 734 815 734 815\" pathLength=\"1\" stroke-width=\"0.8\" stroke-opacity=\"0.240\" style=\"--o:0.240;--d:28s;--dl:-7s\"/> <path d=\"M-435 -255C-435 -255 -367 150 207 277C671 404 739 809 739 809\" pathLength=\"1\" stroke-width=\"0.83\" stroke-opacity=\"0.258\" style=\"--o:0.258;--d:30s;--dl:-7.7s\"/> <path d=\"M-440 -261C-440 -261 -372 144 212 271C676 398 744 803 744 803\" pathLength=\"1\" stroke-width=\"0.86\" stroke-opacity=\"0.276\" style=\"--o:0.276;--d:20s;--dl:-8.4s\"/> <path d=\"M-445 -267C-445 -267 -377 138 217 265C681 392 749 797 749 797\" pathLength=\"1\" stroke-width=\"0.89\" stroke-opacity=\"0.294\" style=\"--o:0.294;--d:22s;--dl:-9.1s\"/> <path d=\"M-450 -273C-450 -273 -382 132 222 259C686 386 754 791 754 791\" pathLength=\"1\" stroke-width=\"0.92\" stroke-opacity=\"0.312\" style=\"--o:0.312;--d:24s;--dl:-9.8s\"/> <path d=\"M-455 -279C-455 -279 -387 126 227 253C691 380 759 785 759 785\" pathLength=\"1\" stroke-width=\"0.95\" stroke-opacity=\"0.330\" style=\"--o:0.330;--d:26s;--dl:-10.5s\"/> <path d=\"M-460 -285C-460 -285 -392 120 232 247C696 374 764 779 764 779\" pathLength=\"1\" stroke-width=\"0.98\" stroke-opacity=\"0.348\" style=\"--o:0.348;--d:28s;--dl:-11.2s\"/> <path d=\"M-465 -291C-465 -291 -397 114 237 241C701 368 769 773 769 773\" pathLength=\"1\" stroke-width=\"1.01\" stroke-opacity=\"0.366\" style=\"--o:0.366;--d:30s;--dl:-11.9s\"/> <path d=\"M-470 -297C-470 -297 -402 108 242 235C706 362 774 767 774 767\" pathLength=\"1\" stroke-width=\"1.04\" stroke-opacity=\"0.384\" style=\"--o:0.384;--d:20s;--dl:-12.6s\"/> <path d=\"M-475 -303C-475 -303 -407 102 247 229C711 356 779 761 779 761\" pathLength=\"1\" stroke-width=\"1.07\" stroke-opacity=\"0.402\" style=\"--o:0.402;--d:22s;--dl:-13.3s\"/> <path d=\"M-480 -309C-480 -309 -412 96 252 223C716 350 784 755 784 755\" pathLength=\"1\" stroke-width=\"1.1\" stroke-opacity=\"0.420\" style=\"--o:0.420;--d:24s;--dl:-14s\"/> <path d=\"M-485 -315C-485 -315 -417 90 257 217C721 344 789 749 789 749\" pathLength=\"1\" stroke-width=\"1.13\" stroke-opacity=\"0.438\" style=\"--o:0.438;--d:26s;--dl:-14.7s\"/> <path d=\"M-490 -321C-490 -321 -422 84 262 211C726 338 794 743 794 743\" pathLength=\"1\" stroke-width=\"1.16\" stroke-opacity=\"0.456\" style=\"--o:0.456;--d:28s;--dl:-15.4s\"/> <path d=\"M-495 -327C-495 -327 -427 78 267 205C731 332 799 737 799 737\" pathLength=\"1\" stroke-width=\"1.19\" stroke-opacity=\"0.474\" style=\"--o:0.474;--d:30s;--dl:-16.1s\"/> <path d=\"M-500 -333C-500 -333 -432 72 272 199C736 326 804 731 804 731\" pathLength=\"1\" stroke-width=\"1.22\" stroke-opacity=\"0.492\" style=\"--o:0.492;--d:20s;--dl:-16.8s\"/> <path d=\"M-505 -339C-505 -339 -437 66 277 193C741 320 809 725 809 725\" pathLength=\"1\" stroke-width=\"1.25\" stroke-opacity=\"0.510\" style=\"--o:0.510;--d:22s;--dl:-17.5s\"/> <path d=\"M-510 -345C-510 -345 -442 60 282 187C746 314 814 719 814 719\" pathLength=\"1\" stroke-width=\"1.28\" stroke-opacity=\"0.528\" style=\"--o:0.528;--d:24s;--dl:-18.2s\"/> <path d=\"M-515 -351C-515 -351 -447 54 287 181C751 308 819 713 819 713\" pathLength=\"1\" stroke-width=\"1.31\" stroke-opacity=\"0.546\" style=\"--o:0.546;--d:26s;--dl:-18.9s\"/> <path d=\"M-520 -357C-520 -357 -452 48 292 175C756 302 824 707 824 707\" pathLength=\"1\" stroke-width=\"1.34\" stroke-opacity=\"0.564\" style=\"--o:0.564;--d:28s;--dl:-19.6s\"/> <path d=\"M-525 -363C-525 -363 -457 42 297 169C761 296 829 701 829 701\" pathLength=\"1\" stroke-width=\"1.37\" stroke-opacity=\"0.582\" style=\"--o:0.582;--d:30s;--dl:-20.3s\"/> <path d=\"M-530 -369C-530 -369 -462 36 302 163C766 290 834 695 834 695\" pathLength=\"1\" stroke-width=\"1.4\" stroke-opacity=\"0.600\" style=\"--o:0.600;--d:20s;--dl:-21s\"/> <path d=\"M-535 -375C-535 -375 -467 30 307 157C771 284 839 689 839 689\" pathLength=\"1\" stroke-width=\"1.43\" stroke-opacity=\"0.618\" style=\"--o:0.618;--d:22s;--dl:-21.7s\"/> <path d=\"M-540 -381C-540 -381 -472 24 312 151C776 278 844 683 844 683\" pathLength=\"1\" stroke-width=\"1.46\" stroke-opacity=\"0.636\" style=\"--o:0.636;--d:24s;--dl:-22.4s\"/> <path d=\"M-545 -387C-545 -387 -477 18 317 145C781 272 849 677 849 677\" pathLength=\"1\" stroke-width=\"1.49\" stroke-opacity=\"0.654\" style=\"--o:0.654;--d:26s;--dl:-23.1s\"/> <path d=\"M-550 -393C-550 -393 -482 12 322 139C786 266 854 671 854 671\" pathLength=\"1\" stroke-width=\"1.52\" stroke-opacity=\"0.672\" style=\"--o:0.672;--d:28s;--dl:-23.8s\"/> <path d=\"M-555 -399C-555 -399 -487 6 327 133C791 260 859 665 859 665\" pathLength=\"1\" stroke-width=\"1.55\" stroke-opacity=\"0.690\" style=\"--o:0.690;--d:30s;--dl:-24.5s\"/> </svg>";
const MGL_DEMO = { username: 'demo', password: 'demo1234', name: 'Liam Botha', email: 'liam@managem.co.za', company: 'ManaGEM', role: 'Sales Manager', demo: true };
// Opened from the website (reference/product/ inside the site) the screen links back to the
// site's pages; opened on its own, it keeps everything inside the product.
const mgInSite = () => /\/reference\/product\/[^/]+$/.test(window.location.pathname);
const mglSite = (page) => '../../' + page;
const mglAccounts = () => { try { return [MGL_DEMO].concat(JSON.parse(localStorage.getItem('managem.accounts') || '[]')); } catch (e) { return [MGL_DEMO]; } };
const mglStart = (a) => {
  try {
    localStorage.setItem('managem.session', JSON.stringify({ name: a.name, username: a.username, email: a.email, company: a.company, role: a.role,
      trialStart: a.demo ? null : a.trialStart, signedInAt: Date.now() }));
  } catch (e) { /* private mode: the prototype falls back to its demo user */ }
};
const MglSvg = ({ d, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{d}</svg>
);

const Login = ({ onSignIn }) => {
  const inSite = mgInSite();
  const [show, setShow] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [user, setUser] = React.useState('');
  const [pass, setPass] = React.useState('');
  const [remember, setRemember] = React.useState(false);
  const [errs, setErrs] = React.useState({});
  const [alert, setAlert] = React.useState(null);
  const userRef = React.useRef(null), passRef = React.useRef(null), alertRef = React.useRef(null);

  React.useEffect(() => { if (alert && alertRef.current) alertRef.current.focus(); }, [alert]);

  const enter = (a) => { setBusy(true); mglStart(a); setTimeout(() => onSignIn(), 450); };

  const submit = (e) => {
    e.preventDefault();
    setAlert(null);
    const id = user.trim(), next = {};
    if (!id) next.user = 'Enter your username.';
    else if (!/^[A-Za-z0-9._@-]{2,64}$/.test(id)) next.user = 'Usernames use letters, numbers, dots, dashes or underscores.';
    if (!pass) next.pass = 'Enter your password.';
    setErrs(next);
    if (next.user) { userRef.current && userRef.current.focus(); return; }
    if (next.pass) { passRef.current && passRef.current.focus(); return; }
    const a = mglAccounts().filter(x => x.username.toLowerCase() === id.toLowerCase() || (x.email || '').toLowerCase() === id.toLowerCase())[0];
    if (!a) { setAlert({ kind: 'err', title: 'We couldn’t find that username.', body: inSite ? 'Check the spelling, or start a free trial to create an account.' : 'Check the spelling, or choose Try the demo.' }); return; }
    if (a.password !== pass) { setErrs({ pass: 'That password isn’t right. Try again, or reset it.' }); passRef.current && passRef.current.focus(); return; }
    enter(a);
  };

  const forgot = (e) => {
    if (inSite) return;
    e.preventDefault();
    setAlert({ kind: 'info', title: 'Forgot your password?', body: 'Ask your ManaGEM administrator to reset it, or email info@gemis.co.za.' });
  };

  const check = <MglSvg strokeWidth="3" d={<path d="M5 12.5l4.5 4.5L19 7.5"/>}/>;

  return (
    <div className="mgl auth">
      <style>{MGL_CSS}</style>
      <aside className="auth-art">
        {inSite
          ? <a className="auth-brand" href={mglSite('index.html')}><img src="assets/managem-logo-reversed.png" alt="ManaGEM home" width="160" height="28" style={{ height: 28, width: 'auto' }}/></a>
          : <span className="auth-brand"><img src="assets/managem-logo-reversed.png" alt="ManaGEM" width="160" height="28" style={{ height: 28, width: 'auto' }}/></span>}
        <div className="auth-paths" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MGL_PATHS }}/>
        <figure className="auth-quote">
          <blockquote><p>“We used to chase job status on WhatsApp and spreadsheets. Now the office sees every quote, job and invoice in one place.”</p></blockquote>
          <figcaption>Operations manager, waterproofing contractor<span>Gauteng · 6 users</span></figcaption>
        </figure>
      </aside>

      <main className="auth-main">
        {inSite && (
          <a className="auth-home" href={mglSite('index.html')}><MglSvg d={<path d="M15 18l-6-6 6-6"/>}/>Home</a>
        )}
        <div className="auth-center">
          <div className="auth-card">
            <span className="auth-logo"><img src="assets/managem-logo.png" alt="ManaGEM" width="137" height="24" style={{ height: 24, width: 'auto' }}/></span>
            <div className="auth-head">
              <h1>Log in to ManaGEM</h1>
              <p>Welcome back. Enter your username and password to continue.</p>
            </div>

            <form className="auth-form" onSubmit={submit} noValidate>
              {alert && (
                <div ref={alertRef} className={'auth-alert ' + alert.kind} role="alert" tabIndex={-1}>
                  <b>{alert.title}</b><span>{alert.body}</span>
                </div>
              )}
              <div className="auth-field">
                <label htmlFor="mgl-user">Username</label>
                <div className="auth-input">
                  <MglSvg d={<><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>}/>
                  <input id="mgl-user" ref={userRef} name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck="false"
                    value={user} onChange={e => setUser(e.target.value)} aria-invalid={errs.user ? 'true' : undefined} aria-describedby={errs.user ? 'mgl-user-err' : undefined}/>
                </div>
                {errs.user && <p className="auth-err" id="mgl-user-err">{errs.user}</p>}
              </div>
              <div className="auth-field">
                <label htmlFor="mgl-pass">Password</label>
                <div className="auth-input">
                  <MglSvg d={<><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>}/>
                  <input id="mgl-pass" ref={passRef} name="password" type={show ? 'text' : 'password'} autoComplete="current-password"
                    value={pass} onChange={e => setPass(e.target.value)} aria-invalid={errs.pass ? 'true' : undefined} aria-describedby={errs.pass ? 'mgl-pass-err' : undefined}/>
                  <button className="auth-reveal" type="button" aria-controls="mgl-pass" aria-pressed={show ? 'true' : 'false'} aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
                    <MglSvg className="i-show" d={<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>}/>
                    <MglSvg className="i-hide" d={<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>}/>
                  </button>
                </div>
                {errs.pass && <p className="auth-err" id="mgl-pass-err">{errs.pass}</p>}
              </div>
              <div className="auth-row">
                <label className="auth-check"><input type="checkbox" name="remember" checked={remember} onChange={e => setRemember(e.target.checked)}/><span className="auth-box" aria-hidden="true">{check}</span>Remember me</label>
                <a className="auth-link" href={inSite ? mglSite('forgot-password.html') : '#login'} onClick={forgot}>Forgot password?</a>
              </div>
              <button className="mgl-btn mgl-btn-primary mgl-btn-lg mgl-btn-block" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
            </form>

            <div className="auth-divider" role="presentation"><span>or</span></div>

            <button type="button" className="mgl-btn mgl-btn-outline mgl-btn-lg mgl-btn-block" disabled={busy} onClick={() => enter(MGL_DEMO)}>
              <MglSvg d={<><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M10 8.5l4 2.5-4 2.5z"/></>}/>Try the demo
            </button>

            {inSite && <p className="auth-signup">Don’t have an account? <a className="auth-link" href={mglSite('signup.html')}>Start free trial</a></p>}
            <p className="auth-hint">Exploring the prototype? Log in with username <b>demo</b> and password <b>demo1234</b>{inSite ? ', or start a free trial to create your own account.' : ', or choose Try the demo.'}</p>
          </div>
        </div>

        <nav className="auth-foot" aria-label="Terms, privacy and support">
          <a href="mailto:info@gemis.co.za?subject=ManaGEM%20terms%20of%20use">Terms of use</a>
          <a href="mailto:info@gemis.co.za?subject=ManaGEM%20privacy%20notice">Privacy</a>
          <a href={inSite ? mglSite('support.html') : 'mailto:info@gemis.co.za?subject=ManaGEM%20support'}>Support</a>
          <span>© {new Date().getFullYear()} GEM Information Systems</span>
        </nav>
      </main>
    </div>
  );
};


// Placeholder for unbuilt nav items
const Placeholder = ({ title, sub }) => (
  <>
    <PageHeader title={title} sub={sub}/>
    <div className="card">
      <EmptyState icon="info" title={`${title} module`}
        sub="This module follows the same patterns established across the system. Use the sidebar to explore other modules."
        action={<button className="btn btn-secondary">Documentation</button>}/>
    </div>
  </>
);

Object.assign(window, { MasterData, Users, Login, Placeholder });
