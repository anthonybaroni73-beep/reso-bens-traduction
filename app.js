'use strict';

const $ = (id) => document.getElementById(id);
const STORE = 'reso_bens_web_v1';
const LANGUAGES = [
  ['Français','fr-FR','fr'],['Anglais','en-US','en'],['Espagnol','es-ES','es'],
  ['Allemand','de-DE','de'],['Italien','it-IT','it'],['Portugais','pt-PT','pt'],
  ['Arabe','ar-SA','ar'],['Chinois','zh-CN','zh'],['Japonais','ja-JP','ja'],
  ['Russe','ru-RU','ru'],['Néerlandais','nl-NL','nl'],['Turc','tr-TR','tr'],
  ['Hindi','hi-IN','hi'],['Swahili','sw-KE','sw'],['Lingala','ln-CD','ln']
];
let state = loadState();
let registerMode = false;
let activeChatId = null;
let recognition = null;
let isListening = false;

function loadState() {
  try {
    const value = JSON.parse(localStorage.getItem(STORE) || '{}');
    return { users: value.users || [], currentUser: value.currentUser || null, chats: value.chats || [] };
  } catch { return { users: [], currentUser: null, chats: [] }; }
}
function saveState() { localStorage.setItem(STORE, JSON.stringify(state)); }
function safeText(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function initials(name) { return (name || 'U').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase(); }
function setAuthMode(mode) {
  registerMode = mode === 'register';
  $('login-tab').classList.toggle('active', !registerMode);
  $('register-tab').classList.toggle('active', registerMode);
  $('name-field').classList.toggle('hidden', !registerMode);
  $('auth-title').textContent = registerMode ? 'Créer votre espace' : 'Bienvenue';
  $('auth-subtitle').textContent = registerMode ? 'Créez un profil sur cet appareil.' : 'Connectez-vous à votre espace local.';
  $('auth-submit').innerHTML = registerMode ? 'Créer mon profil <span>→</span>' : 'Se connecter <span>→</span>';
  $('auth-password').autocomplete = registerMode ? 'new-password' : 'current-password';
  $('auth-error').textContent = '';
}
async function hashPassword(password) {
  if (!crypto.subtle) return password;
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function showWorkspace() {
  $('auth-view').classList.add('hidden');
  $('workspace').classList.remove('hidden');
  const user = state.users.find(u => u.id === state.currentUser);
  if (!user) { state.currentUser = null; saveState(); showAuth(); return; }
  $('profile-name').textContent = user.name;
  $('avatar').textContent = initials(user.name);
  $('side-avatar').textContent = initials(user.name);
  $('side-name').textContent = user.name;
  $('side-email').textContent = user.email;
  renderChats();
  updateLocalCounters();
}
function showAuth() {
  $('workspace').classList.add('hidden');
  $('auth-view').classList.remove('hidden');
}
$('login-tab').addEventListener('click',()=>setAuthMode('login'));
$('register-tab').addEventListener('click',()=>setAuthMode('register'));
$('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = $('auth-email').value.trim().toLowerCase();
  const password = $('auth-password').value;
  const passwordHash = await hashPassword(password);
  $('auth-error').textContent = '';
  if (registerMode) {
    const name = $('auth-name').value.trim();
    if (!name) { $('auth-error').textContent = 'Saisissez votre nom.'; return; }
    if (state.users.some(u=>u.email===email)) { $('auth-error').textContent = 'Un profil existe déjà avec cette adresse sur cet appareil.'; return; }
    const user = {id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, email, passwordHash};
    state.users.push(user); state.currentUser = user.id;
  } else {
    const user = state.users.find(u=>u.email===email && u.passwordHash===passwordHash);
    if (!user) { $('auth-error').textContent = 'Adresse e-mail ou mot de passe incorrect.'; return; }
    state.currentUser = user.id;
  }
  saveState(); $('auth-form').reset(); showWorkspace(); updateLocalCounters();
});
$('logout-button').addEventListener('click',()=>{state.currentUser=null;saveState();activeChatId=null;showAuth();updateLocalCounters();});
$('profile-button').addEventListener('click',()=>{if(state.currentUser){const u=state.users.find(x=>x.id===state.currentUser);alert(`Profil local : ${u?.name||''}\n${u?.email||''}`);}});
$('year').textContent = new Date().getFullYear();

function populateLanguages() {
  for (const id of ['source-language','target-language','conversation-language-a','conversation-language-b','group-language']) {
    $(id).innerHTML = LANGUAGES.map(([name,,code])=>`<option value="${code}">${name}</option>`).join('');
  }
  ['source-language','conversation-language-a','group-language'].forEach(id=>$(id).value='fr'); ['target-language','conversation-language-b'].forEach(id=>$(id).value='en');
}
$('source-text').addEventListener('input',()=>{$('source-count').textContent=`${$('source-text').value.length} / 5000`;});
$('swap-languages').addEventListener('click',()=>{
  const a=$('source-language').value,b=$('target-language').value;
  $('source-language').value=b;$('target-language').value=a;
  const old=$('source-text').value;$('source-text').value=$('translated-text').dataset.value||'';
  $('translated-text').dataset.value=old;
  $('translated-text').textContent=$('source-text').value||'Votre traduction apparaîtra ici.';
  $('source-count').textContent=`${$('source-text').value.length} / 5000`;
});
$('clear-button').addEventListener('click',()=>{$('source-text').value='';$('source-count').textContent='0 / 5000';$('translate-error').textContent='';});
$('translate-button').addEventListener('click',translateText);
async function translateText() {
  const text=$('source-text').value.trim();
  $('translate-error').textContent='';
  if(!text){$('translate-error').textContent='Saisissez un texte à traduire.';return;}
  const button=$('translate-button');button.disabled=true;button.textContent='Traduction en cours…';$('translation-status').textContent='En cours';
  try {
    const pair=`${$('source-language').value}|${$('target-language').value}`;
    const url=`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;
    const response=await fetch(url);
    if(!response.ok) throw new Error('Le service de traduction ne répond pas. Réessayez.');
    const data=await response.json();
    if(data.responseStatus!==200) throw new Error(data.responseDetails || 'La traduction est indisponible.');
    const result=data.responseData?.translatedText;
    if(!result) throw new Error('Aucun résultat reçu.');
    $('translated-text').textContent=result;
    $('translated-text').dataset.value=result;
    $('translation-status').textContent='Terminée';
  } catch(error) {
    $('translate-error').textContent=error.message || 'Erreur pendant la traduction.';
    $('translation-status').textContent='Erreur';
  } finally {button.disabled=false;button.innerHTML='Traduire maintenant <span>→</span>';}
}
$('copy-button').addEventListener('click',async()=>{
  const text=$('translated-text').dataset.value||'';
  if(!text){$('translate-error').textContent='Aucune traduction à copier.';return;}
  try{await navigator.clipboard.writeText(text);$('translate-error').style.color='#16815e';$('translate-error').textContent='Traduction copiée.';}
  catch{$('translate-error').style.color='';$('translate-error').textContent='Copie impossible dans ce navigateur.';}
});
$('speak-button').addEventListener('click',()=>{
  const text=$('translated-text').dataset.value||'';
  if(!text){$('translate-error').textContent='Aucune traduction à écouter.';return;}
  if(!('speechSynthesis' in window)){ $('translate-error').textContent='La lecture vocale n’est pas prise en charge.';return; }
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  const lang=LANGUAGES.find(x=>x[2]===$('target-language').value);
  utterance.lang=lang?.[1]||'en-US';speechSynthesis.speak(utterance);
});
$('mic-button').addEventListener('click',()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){$('translate-error').textContent='La dictée vocale n’est pas disponible dans ce navigateur. Utilisez une version récente de Chrome ou Edge.';return;}
  if(isListening){recognition?.stop();return;}
  recognition=new SpeechRecognition();recognition.lang=LANGUAGES.find(x=>x[2]===$('source-language').value)?.[1]||'fr-FR';
  recognition.interimResults=true;recognition.continuous=false;
  recognition.onstart=()=>{isListening=true;$('mic-button').textContent='■ Arrêter';$('translate-error').textContent='Écoute en cours…';};
  recognition.onresult=(event)=>{let transcript='';for(let i=event.resultIndex;i<event.results.length;i++)transcript+=event.results[i][0].transcript;$('source-text').value=transcript;$('source-count').textContent=`${transcript.length} / 5000`;};
  recognition.onerror=(event)=>{$('translate-error').textContent=event.error==='not-allowed'?'Autorisez le microphone dans votre navigateur.':`Dictée vocale : ${event.error}`;};
  recognition.onend=()=>{isListening=false;$('mic-button').textContent='🎙 Dicter';};
  recognition.start();
});

function switchView(view) {
  ['translate','conversation','group','messages','admin'].forEach(name=>{
    const section=$(name+'-view'); if(section) section.classList.toggle('hidden',name!==view);
  });
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  if(view==='admin') renderAdminUsers();
}
function updateLocalCounters(){
  const total=state.users.length, online=state.currentUser?1:0;
  ['registered-count','admin-registered-count'].forEach(id=>{if($(id))$(id).textContent=total.toLocaleString('fr-FR');});
  ['online-count','admin-online-count'].forEach(id=>{if($(id))$(id).textContent=online.toLocaleString('fr-FR');});
}
function renderAdminUsers(){
  const target=$('admin-user-list'); if(!target)return;
  target.innerHTML=state.users.length?state.users.map(u=>`<div class="admin-user"><strong>${safeText(u.name)}</strong><span>${safeText(u.email)}</span></div>`).join(''):'<p class="muted">Aucun compte local enregistré.</p>';
  updateLocalCounters();
}

document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
$('new-chat-button').addEventListener('click',()=>{$('new-chat-form').reset();$('new-chat-dialog').showModal();});
$('new-chat-form').addEventListener('submit',(event)=>{
  if(event.submitter?.id!=='create-chat-button')return;
  event.preventDefault();
  const name=$('contact-name').value.trim();if(!name)return;
  const chat={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),owner:state.currentUser,contact:name,subject:$('chat-subject').value.trim(),messages:[],createdAt:Date.now()};
  state.chats.unshift(chat);saveState();activeChatId=chat.id;$('new-chat-dialog').close();renderChats();renderActiveChat();
});
function userChats(){return state.chats.filter(c=>c.owner===state.currentUser);}
function renderChats(){
  const chats=userChats();
  $('chat-list').innerHTML=chats.length?chats.map(c=>{
    const last=c.messages[c.messages.length-1];
    return `<button class="chat-row ${c.id===activeChatId?'active':''}" data-chat="${safeText(c.id)}"><span class="avatar">${safeText(initials(c.contact))}</span><span><strong>${safeText(c.contact)}</strong><small>${safeText(last?.text||c.subject||'Nouvelle conversation')}</small></span></button>`;
  }).join(''):'<div class="empty-state"><div class="empty-icon">✉</div><strong>Aucune conversation</strong><p>Créez une conversation locale pour commencer.</p></div>';
  document.querySelectorAll('.chat-row').forEach(b=>b.addEventListener('click',()=>{activeChatId=b.dataset.chat;renderChats();renderActiveChat();}));
  const total=chats.reduce((n,c)=>n+c.messages.length,0);
  $('message-count').textContent=total;$('message-count').classList.toggle('hidden',!total);
}
function renderActiveChat(){
  const chat=userChats().find(c=>c.id===activeChatId);
  if(!chat){$('chat-area').innerHTML='<div class="empty-chat"><div class="empty-icon">☏</div><h2>Vos échanges</h2><p>Sélectionnez une conversation ou créez-en une nouvelle.</p></div>';return;}
  $('chat-area').innerHTML=`<div class="chat-header">${safeText(chat.contact)}${chat.subject?` · ${safeText(chat.subject)}`:''}</div><div id="chat-messages" class="chat-messages">${chat.messages.length?chat.messages.map(m=>`<div class="bubble ${m.mine?'mine':''}">${safeText(m.text)}<time>${new Date(m.time).toLocaleString('fr-FR')}</time></div>`).join(''):'<div class="empty-chat"><p>Écrivez le premier message de cette conversation.</p></div>'}</div><form id="chat-compose" class="chat-compose"><input id="chat-message-input" maxlength="2000" placeholder="Écrire un message…" required><button type="submit" aria-label="Envoyer">➤</button></form>`;
  $('chat-compose').addEventListener('submit',event=>{
    event.preventDefault();const input=$('chat-message-input');const text=input.value.trim();if(!text)return;
    const target=userChats().find(c=>c.id===activeChatId);if(!target)return;
    target.messages.push({text,mine:true,time:Date.now()});saveState();renderChats();renderActiveChat();
    const box=$('chat-messages');if(box)box.scrollTop=box.scrollHeight;
  });
}
$('connection-label').title='Les données sont enregistrées localement dans ce navigateur.';
updateLocalCounters();
populateLanguages();
if(state.currentUser && state.users.some(u=>u.id===state.currentUser)) showWorkspace(); else showAuth();
