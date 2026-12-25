
/* PIPEWORKS shared frontend. Configure Supabase below before using live data. */
const SUPABASE_URL = window.PIPEWORKS_CONFIG?.SUPABASE_URL || "";
const SUPABASE_PUBLISHABLE_KEY = window.PIPEWORKS_CONFIG?.SUPABASE_PUBLISHABLE_KEY || "";
const STORAGE_BUCKET = "intake-photos";
const PRODUCT_BUCKET = "product-images";
const DEMO_PRODUCTS = [];
let db = null;
const configured = /^https:\/\//.test(SUPABASE_URL) && SUPABASE_PUBLISHABLE_KEY.length > 20 && window.supabase?.createClient;
if (configured) db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>[...root.querySelectorAll(s)];
const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => new Intl.NumberFormat("da-DK",{style:"currency",currency:"DKK",maximumFractionDigits:0}).format(Number(n||0));
function toast(msg){const el=$("[data-toast]");if(!el)return;el.textContent=msg;el.classList.remove("hidden");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.add("hidden"),3800)}
function setStatus(form,msg,error=false){const el=$("[data-form-status]",form);if(el){el.textContent=msg;el.style.color=error?"#b42332":"#16834a"}}
function demoMode(){return !db}
async function getProducts(includeSold=false){
 if(!db)return [];
 let q=db.from("products").select("*").order("created_at",{ascending:false});
 if(!includeSold)q=q.eq("status","available");
 const {data,error}=await q;if(error){console.error(error);return []}
 const ids=(data||[]).map(x=>x.id);
 if(!ids.length)return data||[];
 const {data:fits}=await db.from("product_fitments").select("product_id,fitment_label").in("product_id",ids);
 return (data||[]).map(p=>({...p,fitments:(fits||[]).filter(f=>f.product_id===p.id).map(f=>f.fitment_label)}));
}
function productCard(p){
 const image=p.image_url||"";
 const isFavorite=wishlistIds().includes(String(p.id));
 const statusLabels={available:"Tilgængelig",reserved:"Reserveret",sold:"Solgt",draft:"Kladde"};
 return `<article class="card"><a href="product.html?id=${encodeURIComponent(p.id)}"><div class="product-image">${image?`<img src="${escapeHTML(image)}" alt="${escapeHTML(p.title)}" loading="lazy">`:`<div class="image-empty" aria-label="Intet produktbillede tilføjet">INTET BILLEDE ENDNU</div>`}<span class="pill ${p.status==="sold"?"":"red"}">${escapeHTML(statusLabels[p.status]||p.status||"Tilgængelig")}</span></div></a><div class="card-body"><span class="hint">${escapeHTML(p.brand||"PIPEWORKS")} ${p.model?"/ "+escapeHTML(p.model):""}</span><h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(({"2-stroke":"2-takt","4-stroke":"4-takt",other:"Andet",loan:"Lån",loan_repayment:"Tilbagebetaling af lån"})[p.engine_type]||p.engine_type||"")} · ${escapeHTML(({used:"Brugt",cleaned:"Rengjort",restored:"Renoveret",repaired:"Repareret",broken:"Defekt",good:"God stand",worn:"Slidt",new:"Ny"})[(p.condition||"").toLowerCase()]||p.condition||"Stand ikke angivet")}</p><div class="product-meta"><span class="price">${money(p.price)}</span><span class="pill">${(p.fitments||[]).length} modeller</span></div><div class="card-actions"><a class="btn small" href="product.html?id=${encodeURIComponent(p.id)}">Se detaljer</a><button class="btn small secondary favorite-button ${isFavorite?"is-favorite":""}" data-wishlist="${escapeHTML(p.id)}" aria-label="${isFavorite?"Fjern fra favoritter":"Gem som favorit"}" aria-pressed="${isFavorite}"><svg class="inline-icon heart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.8 2.4Z"/></svg></button></div></div></article>`;
}
async function renderProducts(target,products){const el=$(target);if(!el)return;el.innerHTML=products.length?products.map(productCard).join(""):`<div class="empty" style="grid-column:1/-1">Ingen produkter fundet. Prøv at ændre dine filtre, eller <a class="inline-link" href="request.html">efterlys en udstødning</a>.</div>`;bindWishlist()}
function wishlistIds(){try{return JSON.parse(localStorage.getItem("pw-wishlist")||"[]")}catch{return []}}
function toggleWishlist(id){let ids=wishlistIds();ids=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];localStorage.setItem("pw-wishlist",JSON.stringify(ids));toast(ids.includes(id)?"Tilføjet til favoritter":"Fjernet fra favoritter");return ids.includes(id)}
function bindWishlist(){$$("[data-wishlist]").forEach(b=>{const active=wishlistIds().includes(String(b.dataset.wishlist));b.classList.toggle("is-favorite",active);b.setAttribute("aria-pressed",String(active));b.setAttribute("aria-label",active?"Fjern fra favoritter":"Gem som favorit");b.onclick=()=>{toggleWishlist(b.dataset.wishlist);const now=wishlistIds().includes(String(b.dataset.wishlist));b.classList.toggle("is-favorite",now);b.setAttribute("aria-pressed",String(now));b.setAttribute("aria-label",now?"Fjern fra favoritter":"Gem som favorit");if(document.body.dataset.page==="marketplace"&&$("#show-favorites-only")?.checked)$("#show-favorites-only").dispatchEvent(new Event("change"));};})}
function initNav(){
 const toggle=$("[data-menu-toggle]"),nav=$("[data-nav]");toggle?.addEventListener("click",()=>nav.classList.toggle("open"));
 const page=document.body.dataset.page;$$("[data-navlink]").forEach(a=>{if(a.dataset.navlink===page)a.classList.add("active")});
 const year=$("[data-year]");if(year)year.textContent=new Date().getFullYear();
}
async function initHome(){const p=await getProducts();await renderProducts("#home-products",p.slice(0,3))}
async function initMarketplace(){
 const all=await getProducts(true);
 const brandEl=$("#filter-exhaust-brand"),scooterEl=$("#filter-scooter"),typeEl=$("#filter-type"),conditionEl=$("#filter-condition");
 const minEl=$("#price-min"),maxEl=$("#price-max"),fillEl=$("#price-range-fill"),favoritesOnlyEl=$("#show-favorites-only");
 const minLabel=$("#price-min-label"),maxLabel=$("#price-max-label");
 const normalize=v=>(v||"").trim().toLocaleLowerCase("da");
 const formatPrice=v=>new Intl.NumberFormat("da-DK").format(Number(v||0))+" kr.";
 function apply(){
  let min=Number(minEl.value),max=Number(maxEl.value);
  if(min>max){if(document.activeElement===minEl){max=min;maxEl.value=String(max)}else{min=max;minEl.value=String(min)}}
  minLabel.textContent=formatPrice(min);maxLabel.textContent=formatPrice(max);
  const minPct=(min/10000)*100,maxPct=(max/10000)*100;
  fillEl.style.left=minPct+"%";fillEl.style.width=(maxPct-minPct)+"%";
  const brand=normalize(brandEl.value),scooter=normalize(scooterEl.value),type=typeEl.value,condition=conditionEl.value,wished=wishlistIds();
  let out=all.filter(p=>{
   const fit=(p.fitments||[]).map(normalize);
   const price=Number(p.price||0);
   return (!brand||normalize(p.brand).includes(brand))
    &&(!scooter||fit.some(x=>x.includes(scooter)))
    &&(!type||p.engine_type===type)
    &&(!condition||normalize(p.condition)===condition)
    &&(!favoritesOnlyEl?.checked||wished.includes(String(p.id)))
    &&price>=min&&price<=max;
  });
  $("#market-count").textContent=`${out.length} ${out.length===1?"annonce fundet":"annoncer fundet"}`;
  renderProducts("#market-products",out);
 }
 [brandEl,scooterEl].forEach(el=>el.addEventListener("input",apply));
 [typeEl,conditionEl,minEl,maxEl,favoritesOnlyEl].filter(Boolean).forEach(el=>{el.addEventListener("input",apply);el.addEventListener("change",apply)});
 [minEl,maxEl].forEach(el=>el.addEventListener("pointerdown",()=>{minEl.style.zIndex=el===minEl?3:2;maxEl.style.zIndex=el===maxEl?3:2}));
 $("#clear-filters").addEventListener("click",()=>{brandEl.value="";scooterEl.value="";typeEl.value="";conditionEl.value="";if(favoritesOnlyEl)favoritesOnlyEl.checked=false;minEl.value="0";maxEl.value="10000";apply()});
 apply();
}
async function initProduct(){const id=new URLSearchParams(location.search).get("id");const root=$("#product-detail");if(!id){root.innerHTML='<div class="empty">Intet produkt valgt. <a class="inline-link" href="marketplace.html">Se markedet</a>.</div>';return}
 let p;if(db){const {data}=await db.from("products").select("*").eq("id",id).maybeSingle();p=data}else p=DEMO_PRODUCTS.find(x=>x.id===id);
 if(!p){root.innerHTML='<div class="empty">Produktet blev ikke fundet. Det kan være fjernet eller solgt.</div>';return}
 const productImages=[...new Set([...(Array.isArray(p.image_urls)?p.image_urls:[]),p.image_url].filter(Boolean))];
 root.innerHTML=`<div class="product-layout"><div class="product-gallery">${productImages.length?productImages.map((url,i)=>`<button class="product-gallery-item" type="button" data-gallery-image="${i}" aria-label="Vis billede ${i+1}"><img src="${escapeHTML(url)}" alt="${escapeHTML(p.title)} – billede ${i+1}" loading="lazy"></button>`).join(""):`<div class="product-large"><div class="image-empty">INTET BILLEDE ENDNU</div></div>`}</div><div class="product-info"><span class="eyebrow">PIPEWORKS-annonce</span><h2>${escapeHTML(p.title)}</h2><p class="muted">${escapeHTML(p.brand||"")} ${escapeHTML(p.model||"")}</p><div class="price">${money(p.price)}</div><p>${escapeHTML(p.description||"Ingen beskrivelse tilføjet.")}</p><p><b>Stand:</b> ${escapeHTML(({used:"Brugt",cleaned:"Rengjort",restored:"Renoveret",repaired:"Repareret",broken:"Defekt",good:"God stand",worn:"Slidt",new:"Ny"})[(p.condition||"").toLowerCase()]||p.condition||"Ikke angivet")}<br><b>Motor:</b> ${escapeHTML(({"2-stroke":"2-takt","4-stroke":"4-takt",other:"Andet"})[p.engine_type]||p.engine_type||"Ikke angivet")}<br><b>Status:</b> ${escapeHTML(({available:"Tilgængelig",reserved:"Reserveret",sold:"Solgt",draft:"Kladde"})[p.status]||p.status||"Tilgængelig")}</p><h3>Passer til følgende scootere</h3><div class="fitment-list">${(p.fitments||[]).map(x=>`<span>${escapeHTML(x)}</span>`).join("")||"Kontakt os for at få bekræftet kompatibiliteten."}</div><div class="hero-actions">${p.dba_url?`<a class="btn" href="${escapeHTML(p.dba_url)}" target="_blank" rel="noopener">Se annoncen på DBA ↗</a>`:`<a class="btn" href="index.html#contact">Spørg om denne del</a>`}<button class="secondary favorite-button ${wishlistIds().includes(String(p.id))?"is-favorite":""}" data-wishlist="${escapeHTML(p.id)}" aria-pressed="${wishlistIds().includes(String(p.id))}" aria-label="${wishlistIds().includes(String(p.id))?"Fjern fra favoritter":"Gem som favorit"}"><svg class="inline-icon heart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.8 2.4Z"/></svg> Gem som favorit</button></div><p class="hint">Kontrollér kompatibilitet og gældende regler, før du køber. DBAs annonce og sælgers vilkår gælder.</p></div></div>`;
 $$('[data-gallery-image]').forEach((button)=>button.addEventListener('click',()=>{const url=productImages[Number(button.dataset.galleryImage)];if(url)window.open(url,'_blank','noopener')}));
 bindWishlist()
}
async function initWishlist(){const ids=wishlistIds();const all=await getProducts(true);const chosen=all.filter(p=>ids.includes(p.id));await renderProducts("#wishlist-products",chosen)}
async function uploadFiles(files,bucket,pathPrefix){if(!db)throw new Error("Tilslut Supabase først.");const urls=[];for(const file of [...files]){if(!file.type.startsWith("image/"))throw new Error("Kun billedfiler er tilladt.");if(file.size>5*1024*1024)throw new Error("Hvert billede må højst fylde 5 MB.");const ext=(file.name.split(".").pop()||"jpg").replace(/[^a-z0-9]/gi,"");const path=`${pathPrefix}/${crypto.randomUUID()}.${ext}`;const {error}=await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;urls.push({path,bucket})}return urls}
function filePreview(input){input?.addEventListener("change",()=>{const box=$("[data-image-preview]");if(!box)return;box.innerHTML="";[...input.files].slice(0,5).forEach(f=>{const img=document.createElement("img");img.src=URL.createObjectURL(f);box.append(img)})})}

async function initFreshen(){
 const form=$("#freshen-request-form"),input=$("#freshen-photo");
 filePreview(input);
 form?.addEventListener("submit",async e=>{
  e.preventDefault();
  const d=Object.fromEntries(new FormData(form)),file=input.files[0];
  if(!db){setStatus(form,"Supabase er ikke konfigureret endnu. Kontrollér config.js.",true);return}
  if(!file){setStatus(form,"Vælg et billede af udstødningen.",true);return}
  try{
   const id=crypto.randomUUID();
   const photos=await uploadFiles([file],STORAGE_BUCKET,`service-requests/${id}`);
   const {error}=await db.from("service_requests").insert({id,name:d.name,contact:d.contact,exhaust_brand:d.exhaust_brand,exhaust_model:d.exhaust_model,photo_path:photos[0].path,description:d.description});
   if(error)throw error;
   form.reset();$("[data-image-preview]",form).innerHTML="";
   setStatus(form,"Din forespørgsel er sendt. PIPEWORKS gennemgår billedet og kontakter dig.");
  }catch(err){setStatus(form,err.message||"Forespørgslen kunne ikke sendes.",true)}
 });
}
async function initRequest(){const form=$("#request-form");form?.addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));if(!db){setStatus(form,"Supabase er ikke konfigureret endnu. Udfyld config.js og kør SQL-opsætningen.",true);return}try{const {error}=await db.from("customer_requests").insert({name:d.name,contact:d.contact,exhaust_brand:d.exhaust_brand||null,exhaust_model:d.exhaust_model||null});if(error)throw error;form.reset();setStatus(form,"Din efterlysning er sendt. PIPEWORKS kontakter dig.");}catch(err){setStatus(form,err.message||"Efterlysningen kunne ikke sendes.",true)}})}
async function initSell(){
 const form=$("#sell-form"),input=$('input[name="photos"]',form);filePreview(input);
 form?.addEventListener("submit",async e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(form));const file=input.files[0];
  if(!db){setStatus(form,"Supabase er ikke konfigureret endnu. Kontrollér config.js.",true);return}
  if(!file){setStatus(form,"Vælg et billede af udstødningen.",true);return}
  try{
   const id=crypto.randomUUID();const photos=await uploadFiles([file],STORAGE_BUCKET,`seller-offers/${id}`);
   const {error}=await db.from("seller_offers").insert({id,seller_name:d.seller_name,contact:d.contact,exhaust_brand:d.exhaust_brand,exhaust_model:d.exhaust_model||null,requested_work:d.requested_work||null,contact_consent:d.contact_consent==="true",photo_paths:photos.map(x=>x.path)});
   if(error)throw error;form.reset();$("[data-image-preview]").innerHTML="";setStatus(form,"Dit tilbud er sendt. PIPEWORKS gennemgår det og kontakter dig.");
  }catch(err){setStatus(form,err.message||"Tilbuddet kunne ikke sendes.",true)}
 });
}
async function initContact(){const form=$("#contact-form");form?.addEventListener("submit",async e=>{e.preventDefault();if(!db){setStatus(form,"Supabase er ikke konfigureret endnu.",true);return}const d=Object.fromEntries(new FormData(form));try{const {error}=await db.from("contact_messages").insert({name:d.name,contact:d.contact,message:d.message});if(error)throw error;form.reset();setStatus(form,"Beskeden er sendt. Tak fordi du kontaktede PIPEWORKS.");}catch(err){setStatus(form,err.message,true)}})}
async function initPortfolio(){const el=$("#portfolio-grid");if(!el)return;if(!db){el.innerHTML='<div class="empty">Galleriindhold vises, når Supabase er tilsluttet.</div>';return}const {data,error}=await db.from("portfolio_projects").select("*").eq("published",true).order("created_at",{ascending:false});if(error||!data?.length){el.innerHTML='<div class="empty">Der er endnu ikke offentliggjort galleriindhold. Kig forbi igen senere.</div>';return}el.innerHTML=data.map(p=>`<article class="card"><div class="product-image">${p.image_url?`<img src="${escapeHTML(p.image_url)}" alt="${escapeHTML(p.title)}">`:`<div class="image-empty">INTET BILLEDE ENDNU</div>`}</div><div class="card-body"><h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.description||"")}</p><span class="pill">${escapeHTML(p.work_type||"Værkstedsprojekt")}</span></div></article>`).join("")}
async function isAdmin(){if(!db)return false;const {data:{user}}=await db.auth.getUser();if(!user)return false;const {data,error}=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();return !!data&&!error}
async function initLogin(){const form=$("#login-form");form?.addEventListener("submit",async e=>{e.preventDefault();if(!db){setStatus(form,"Konfigurér Supabase først.",true);return}const d=Object.fromEntries(new FormData(form));const {error}=await db.auth.signInWithPassword({email:d.email,password:d.password});if(error){setStatus(form,error.message,true);return}if(!(await isAdmin())){await db.auth.signOut();setStatus(form,"Denne konto har ikke administratoradgang til PIPEWORKS.",true);return}location.href="admin.html"});if(db&&await isAdmin())location.href="admin.html"}
function adminTab(name){$$("[id^='admin-panel-']").forEach(el=>el.classList.add("hidden"));$("#admin-panel-"+name)?.classList.remove("hidden");$$("[data-admin-tab]").forEach(a=>a.classList.toggle("active",a.dataset.adminTab===name))}
async function adminRefresh(){
 const [products,requests,offers,services]=await Promise.all([
 db.from("products").select("*").order("created_at",{ascending:false}),
 db.from("customer_requests").select("*").order("created_at",{ascending:false}),
 db.from("seller_offers").select("*").order("created_at",{ascending:false}),
 db.from("service_requests").select("*").order("created_at",{ascending:false})
 ]);
 const ps=products.data||[],rs=requests.data||[],os=offers.data||[],ss=services.data||[];
 const statusDa={available:"Tilgængelig",reserved:"Reserveret",sold:"Solgt",draft:"Kladde",new:"Ny",contacted:"Kontaktet",searching:"Søger",found:"Fundet",completed:"Afsluttet",closed:"Lukket",accepted:"Accepteret",rejected:"Afvist"};
 $("#stat-products").textContent=ps.length;$("#stat-available").textContent=ps.filter(p=>p.status==="available").length;$("#stat-requests").textContent=rs.filter(r=>!["completed","closed"].includes(r.status)).length+ss.filter(r=>!["completed","declined"].includes(r.status)).length;$("#stat-offers").textContent=os.filter(o=>o.status==="new").length;
 $("#admin-products").innerHTML=ps.map(p=>`<tr><td><b>${escapeHTML(p.title)}</b><br><span class="hint">${escapeHTML(p.brand||"")}</span></td><td>${money(p.price)}</td><td><span class="pill">${escapeHTML(statusDa[p.status]||p.status)}</span></td><td><button class="small secondary" data-status-product="${p.id}" data-next="${p.status==="sold"?"available":"sold"}">${p.status==="sold"?"Markér som tilgængelig":"Markér som solgt"}</button> <button class="small secondary" data-delete-product="${p.id}">Slet</button></td></tr>`).join("")||'<tr><td colspan="4">Ingen produkter endnu.</td></tr>';
 $("#admin-requests").innerHTML=rs.map(r=>`<div class="request-card"><div class="admin-top"><b>${escapeHTML(r.exhaust_brand||"Efterlysning af udstødning")} ${escapeHTML(r.exhaust_model||"")}</b><select data-request-status="${r.id}">${["new","contacted","searching","found","completed","closed"].map(s=>`<option value="${s}" ${r.status===s?"selected":""}>${statusDa[s]}</option>`).join("")}</select></div><p>${escapeHTML(r.name)} · ${escapeHTML(r.contact||"")}</p><textarea data-request-note="${r.id}" placeholder="Private administratornoter…">${escapeHTML(r.admin_notes||"")}</textarea><button class="small secondary" data-save-note="${r.id}">Gem note</button> <a class="btn small" href="${String(r.contact||"").includes("@")?"mailto:":"tel:"}${encodeURIComponent(r.contact||"")}">Kontakt kunden</a></div>`).join("")||'<div class="empty">Ingen efterlysninger endnu.</div>';
 $("#admin-offers").innerHTML=os.map(o=>`<div class="request-card"><div class="admin-top"><b>${escapeHTML(o.exhaust_brand)} ${escapeHTML(o.exhaust_model||"")}</b><select data-offer-status="${o.id}">${["new","contacted","accepted","rejected","completed"].map(s=>`<option value="${s}" ${o.status===s?"selected":""}>${statusDa[s]}</option>`).join("")}</select></div><p>${escapeHTML(o.seller_name)} · ${escapeHTML(o.contact||o.phone||o.email||"")}</p><p>${escapeHTML(o.requested_work||"Ingen særlige ønsker angivet.")}</p><p class="hint">Kontakt accepteret: ${o.contact_consent?"Ja":"Nej / ikke registreret"}</p><div class="image-preview">${(o.photo_paths||[]).map(path=>`<button class="small secondary" data-offer-photo="${escapeHTML(path)}">Se billede</button>`).join("")}</div><textarea data-offer-note="${o.id}" placeholder="Private administratornoter…">${escapeHTML(o.admin_notes||"")}</textarea><button class="small secondary" data-save-offer-note="${o.id}">Gem note</button> <a class="btn small" href="${String(o.contact||o.phone||"").includes("@")?"mailto:":"tel:"}${encodeURIComponent(o.contact||o.phone||"")}">Kontakt sælger</a></div>`).join("")||'<div class="empty">Ingen købstilbud endnu.</div>';

 $("#admin-services").innerHTML=ss.map(r=>{
  const contact=String(r.contact||"");
  const contactLink=contact.includes("@")?'<a class="btn small" href="mailto:'+encodeURIComponent(contact)+'">Send e-mail</a>':'<a class="btn small" href="sms:'+encodeURIComponent(contact)+'">Send SMS</a> <a class="btn small secondary" href="tel:'+encodeURIComponent(contact)+'">Ring</a>';
  const labels={new:"Ny",accepted:"Accepteret",declined:"Afvist",contacted:"Kontaktet",completed:"Afsluttet"};
  return '<div class="request-card"><div class="admin-top"><b>'+escapeHTML(r.exhaust_brand)+' '+escapeHTML(r.exhaust_model)+'</b><select data-service-status="'+r.id+'">'+["new","accepted","declined","contacted","completed"].map(st=>'<option value="'+st+'" '+(r.status===st?'selected':'')+'>'+labels[st]+'</option>').join("")+'</select></div><p><b>'+escapeHTML(r.name)+'</b> · '+escapeHTML(contact)+'</p><p>'+escapeHTML(r.description)+'</p><div class="image-preview"><button class="small secondary" data-service-photo="'+escapeHTML(r.photo_path)+'">Se billede</button></div><textarea data-service-note="'+r.id+'" placeholder="Private administratornoter…">'+escapeHTML(r.admin_notes||"")+'</textarea><button class="small secondary" data-save-service-note="'+r.id+'">Gem note</button> '+contactLink+'</div>';
 }).join("")||'<div class="empty">Ingen Frisk op-forespørgsler endnu.</div>';
 $("#admin-sales").innerHTML=ps.filter(p=>p.status==="sold").map(p=>`<tr><td><b>${escapeHTML(p.title)}</b></td><td>${money(p.price)}</td><td>${escapeHTML(p.brand||"")} ${escapeHTML(p.model||"")}</td><td><span class="pill">Solgt</span></td></tr>`).join("")||'<tr><td colspan="4">Ingen produkter er solgt endnu. Markér et produkt som solgt under Produkter.</td></tr>';
 $("#admin-portfolio-list").innerHTML="Galleriindhold administreres via databasen i denne version.";
 $("#connection-state").textContent="Forbundet til Supabase. Administratorsessionen er aktiv.";
 bindAdminActions();
}
function bindAdminActions(){
 $$("[data-status-product]").forEach(b=>b.onclick=async()=>{const {error}=await db.from("products").update({status:b.dataset.next}).eq("id",b.dataset.statusProduct);if(error)toast(error.message);else{toast("Produktets status er opdateret");adminRefresh()}});
 $$("[data-delete-product]").forEach(b=>b.onclick=async()=>{if(!confirm("Vil du slette dette produkt?"))return;const {error}=await db.from("products").delete().eq("id",b.dataset.deleteProduct);if(error)toast(error.message);else{toast("Produktet er slettet");adminRefresh()}});
 $$("[data-request-status]").forEach(s=>s.onchange=async()=>{const {error}=await db.from("customer_requests").update({status:s.value}).eq("id",s.dataset.requestStatus);toast(error?error.message:"Efterlysningens status er opdateret")});
 $$("[data-save-note]").forEach(b=>b.onclick=async()=>{const id=b.dataset.saveNote,n=$(`[data-request-note="${id}"]`).value;const {error}=await db.from("customer_requests").update({admin_notes:n}).eq("id",id);toast(error?error.message:"Noten er gemt")});
 $$("[data-offer-status]").forEach(s=>s.onchange=async()=>{const {error}=await db.from("seller_offers").update({status:s.value}).eq("id",s.dataset.offerStatus);toast(error?error.message:"Tilbuddets status er opdateret")});
 $$("[data-save-offer-note]").forEach(b=>b.onclick=async()=>{const id=b.dataset.saveOfferNote,n=$(`[data-offer-note="${id}"]`).value;const {error}=await db.from("seller_offers").update({admin_notes:n}).eq("id",id);toast(error?error.message:"Noten er gemt")});
 $$("[data-offer-photo]").forEach(b=>b.onclick=async()=>{const {data,error}=await db.storage.from(STORAGE_BUCKET).createSignedUrl(b.dataset.offerPhoto,300);if(error)toast(error.message);else window.open(data.signedUrl,"_blank","noopener")});

 $$("[data-service-status]").forEach(el=>el.onchange=async()=>{const {error}=await db.from("service_requests").update({status:el.value}).eq("id",el.dataset.serviceStatus);toast(error?error.message:"Frisk op-forespørgslens status er opdateret")});
 $$("[data-save-service-note]").forEach(b=>b.onclick=async()=>{const id=b.dataset.saveServiceNote,n=$('[data-service-note="'+id+'"]').value;const {error}=await db.from("service_requests").update({admin_notes:n}).eq("id",id);toast(error?error.message:"Noten er gemt")});
 $$("[data-service-photo]").forEach(b=>b.onclick=async()=>{const {data,error}=await db.storage.from(STORAGE_BUCKET).createSignedUrl(b.dataset.servicePhoto,300);if(error)toast(error.message);else window.open(data.signedUrl,"_blank","noopener")});
}

const FINANCE_CATEGORIES={exhausts:"Udstødninger",purchases:"Andre varekøb",shipping:"Fragt og forsendelse",materials:"Materialer",packaging:"Emballage",tools:"Værktøj og udstyr",cleaning:"Rengøring og pleje",sales:"Salg af varer",services:"Service / Frisk op",advertising:"Markedsføring",website:"Hjemmeside og software",fees:"Gebyrer",refund:"Tilbagebetaling",other:"Andet",loan:"Lån",loan_repayment:"Tilbagebetaling af lån"};
const FINANCE_TYPE_CATEGORIES={
 income:["sales","services","refund","loan","other"],
 expense:["exhausts","purchases","shipping","materials","packaging","tools","cleaning","advertising","website","fees","other"]
};
function financeUpdateCategoryOptions(selected){
 const type=$("#finance-type").value,select=$("#finance-category"),allowed=FINANCE_TYPE_CATEGORIES[type]||FINANCE_TYPE_CATEGORIES.expense;
 select.innerHTML=allowed.map(key=>'<option value="'+key+'">'+FINANCE_CATEGORIES[key]+'</option>').join("");
 select.value=allowed.includes(selected)?selected:allowed[0];
}
function financeUpdateOrderNumberVisibility(){
 const field=$("#finance-order-number-field");if(!field)return;
 field.classList.toggle("hidden",$("#finance-type").value!=="expense");
}
let financeEntries=[];
let financeRepaymentLoanId=null;

const financeDateFmt=new Intl.DateTimeFormat("da-DK");
const financeMoney=n=>new Intl.NumberFormat("da-DK",{style:"currency",currency:"DKK",minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n||0));
function financeFiltered(){
 const type=$("#finance-filter-type")?.value||"all",cat=$("#finance-filter-category")?.value||"all",month=$("#finance-filter-month")?.value||"",sort=$("#finance-sort")?.value||"date-desc";
 let rows=financeEntries.filter(x=>(type==="all"||x.entry_type===type)&&(cat==="all"||x.category===cat)&&(!month||String(x.transaction_date).startsWith(month)));
 rows.sort((a,b)=>sort==="date-asc"?a.transaction_date.localeCompare(b.transaction_date):sort==="amount-desc"?Number(b.amount_dkk)-Number(a.amount_dkk):sort==="amount-asc"?Number(a.amount_dkk)-Number(b.amount_dkk):b.transaction_date.localeCompare(a.transaction_date));
 return rows;
}
async function financeRefresh(){
 const body=$("#finance-rows");if(body)body.innerHTML='<tr><td colspan="6">Henter…</td></tr>';
 const {data,error}=await db.from("finance_transactions").select("*").order("transaction_date",{ascending:false}).order("created_at",{ascending:false});
 if(error){if(body)body.innerHTML='<tr><td colspan="6">Kunne ikke hente økonomiposter: '+escapeHTML(error.message)+'</td></tr>';return}
 financeEntries=data||[];
 const income=financeEntries.filter(x=>x.entry_type==="income").reduce((n,x)=>n+Number(x.amount_dkk),0);
 const expenses=financeEntries.filter(x=>x.entry_type==="expense").reduce((n,x)=>n+Number(x.amount_dkk),0);
 const itemExpenses=financeEntries.filter(x=>x.entry_type==="expense").reduce((n,x)=>n+Number(x.item_amount_dkk??x.amount_dkk),0);
 const shippingExpenses=financeEntries.filter(x=>x.entry_type==="expense").reduce((n,x)=>n+Number(x.shipping_amount_dkk||0),0);
 $("#finance-income").textContent=financeMoney(income);$("#finance-expenses").textContent=financeMoney(expenses);$("#finance-profit").textContent=financeMoney(income-expenses);$("#finance-count").textContent=String(financeEntries.length);
 $("#finance-item-expenses").textContent=financeMoney(itemExpenses);$("#finance-shipping-expenses").textContent=financeMoney(shippingExpenses);
 financeRenderRows();
}
function financeRenderRows(){
 const rows=financeFiltered(),body=$("#finance-rows");
 body.innerHTML=rows.map(x=>'<tr><td>'+escapeHTML(x.transaction_date)+'</td><td><span class="pill">'+(x.entry_type==="income"?"Indtægt":"Udgift")+'</span>'+(x.is_loan?'<br><span class="hint">'+(x.loan_repaid_at?"Lån · tilbagebetalt "+escapeHTML(x.loan_repaid_at):"Lån · ikke tilbagebetalt")+'</span>':"")+(x.loan_parent_id?'<br><span class="hint">Lånet er tilbagebetalt</span>':"")+'</td><td>'+escapeHTML(FINANCE_CATEGORIES[x.category]||x.category)+'</td><td><b>'+escapeHTML(x.description)+'</b>'+(x.counterparty?'<br><span class="hint">'+escapeHTML(x.counterparty)+'</span>':"")+(x.item_reference?'<br><span class="hint">'+escapeHTML(x.item_reference)+'</span>':"")+(x.order_number?'<br><span class="hint">Ordrenr.: '+escapeHTML(x.order_number)+'</span>':"")+'</td><td class="'+(x.entry_type==="income"?"finance-positive":"finance-negative")+'"><b>'+(x.entry_type==="income"?"+":"−")+financeMoney(x.amount_dkk)+'</b><br><span class="hint">Vare/ydelse: '+financeMoney(x.item_amount_dkk??x.amount_dkk)+'</span><br><span class="hint">Fragt: '+financeMoney(x.shipping_amount_dkk||0)+'</span></td><td>'+(x.is_loan&&!x.loan_repaid_at?'<button class="small" data-finance-repay="'+x.id+'">Markér tilbagebetalt</button> ':"")+'<button class="small secondary" data-finance-edit="'+x.id+'">Redigér</button> <button class="small secondary" data-finance-delete="'+x.id+'">Slet</button></td></tr>').join("")||'<tr><td colspan="6">Ingen registreringer matcher filtrene.</td></tr>';
 $("#finance-filter-summary").textContent=rows.length+" af "+financeEntries.length+" registreringer vises.";
 $$("[data-finance-repay]").forEach(b=>b.onclick=()=>financeBeginRepayment(b.dataset.financeRepay));
 $$("[data-finance-edit]").forEach(b=>b.onclick=()=>financeEdit(b.dataset.financeEdit));
 $$("[data-finance-delete]").forEach(b=>b.onclick=()=>financeDelete(b.dataset.financeDelete));
}
function financeBeginRepayment(id){const loan=financeEntries.find(x=>x.id===id);if(!loan||!loan.is_loan||loan.loan_repaid_at)return;financeRepaymentLoanId=id;const now=new Date(),today=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");$("#finance-repay-date").value=today;$("#finance-repay-description").textContent=loan.description+" · "+financeMoney(loan.amount_dkk);$("#finance-repay-status").textContent="";$("#finance-repay-panel").classList.remove("hidden");$("#finance-repay-panel").scrollIntoView({behavior:"smooth",block:"center"});}
function financeCloseRepayment(){$("#finance-repay-panel").classList.add("hidden");financeRepaymentLoanId=null;}
async function financeConfirmRepayment(){if(!financeRepaymentLoanId)return;const date=$("#finance-repay-date").value;if(!date){$("#finance-repay-status").textContent="Vælg datoen for tilbagebetalingen.";return}$("#finance-repay-confirm").disabled=true;$("#finance-repay-status").textContent="Registrerer tilbagebetaling…";const {data,error}=await db.rpc("repay_finance_loan",{p_loan_id:financeRepaymentLoanId,p_paid_date:date});$("#finance-repay-confirm").disabled=false;if(error){$("#finance-repay-status").textContent=error.message;return}toast("Lånet er markeret som tilbagebetalt, og udgiften er oprettet.");financeCloseRepayment();await financeRefresh();}
function financeEdit(id){
 const x=financeEntries.find(e=>e.id===id);if(!x)return;
 const f=$("#finance-form");Object.entries({id:x.id,entry_type:x.entry_type,item_amount_dkk:x.item_amount_dkk??x.amount_dkk,shipping_amount_dkk:x.shipping_amount_dkk??0,transaction_date:x.transaction_date,description:x.description,counterparty:x.counterparty||"",item_reference:x.item_reference||"",order_number:x.order_number||""}).forEach(([k,v])=>{if(f.elements[k])f.elements[k].value=v});financeUpdateCategoryOptions(x.is_loan?"loan":x.category);
 $("#finance-form-title").textContent="Redigér registrering";$("#finance-submit").textContent="Gem ændringer";$("#finance-cancel").classList.remove("hidden");f.scrollIntoView({behavior:"smooth",block:"center"});
}
async function financeDelete(id){
 if(!confirm("Vil du slette denne økonomipost?"))return;
 const {error}=await db.from("finance_transactions").delete().eq("id",id);
 if(error){toast(error.message);return}toast("Registreringen er slettet");await financeRefresh();
}
function financeCsv(){
 const rows=financeFiltered(),headers=["Dato","Type","Kategori","Beskrivelse","Modpart","Vare/reference","Ordrenummer","Vare/ydelse DKK","Fragt DKK","Total DKK"];
 const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const csv="\uFEFF"+[headers,...rows.map(x=>[x.transaction_date,x.entry_type==="income"?"Indtægt":"Udgift",FINANCE_CATEGORIES[x.category]||x.category,x.description,x.counterparty,x.item_reference,x.order_number,Number(x.item_amount_dkk??x.amount_dkk).toFixed(2),Number(x.shipping_amount_dkk||0).toFixed(2),Number(x.amount_dkk).toFixed(2)])].map(r=>r.map(q).join(";")).join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="pipeworks-oekonomi.csv";a.click();URL.revokeObjectURL(url);
}
function initFinance(){
 const f=$("#finance-form"),now=new Date(),today=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
 $("#finance-date").value=today;financeUpdateCategoryOptions();financeUpdateOrderNumberVisibility();$("#finance-type").addEventListener("change",()=>{financeUpdateCategoryOptions();financeUpdateOrderNumberVisibility()});
 ["finance-filter-type","finance-filter-category","finance-filter-month","finance-sort"].forEach(id=>$("#"+id).addEventListener("change",financeRenderRows));
 $("#refresh-finance").onclick=financeRefresh;$("#finance-export").onclick=financeCsv;$("#finance-repay-cancel").onclick=financeCloseRepayment;$("#finance-repay-confirm").onclick=financeConfirmRepayment;
 $("#finance-cancel").onclick=()=>{f.reset();f.elements.id.value="";financeUpdateCategoryOptions();financeUpdateOrderNumberVisibility();$("#finance-date").value=today;$("#finance-form-title").textContent="＋ Ny registrering";$("#finance-submit").textContent="Gem registrering";$("#finance-cancel").classList.add("hidden");$("#finance-status").textContent=""};
 f.onsubmit=async e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(f));
  const itemAmount=Number(d.item_amount_dkk),shippingAmount=Number(d.shipping_amount_dkk||0);if(!Number.isFinite(itemAmount)||itemAmount<=0||!Number.isFinite(shippingAmount)||shippingAmount<0){$("#finance-status").textContent="Kontrollér varebeløb og fragtbeløb.";return}const payload={entry_type:d.entry_type,category:d.category,item_amount_dkk:itemAmount,shipping_amount_dkk:shippingAmount,amount_dkk:itemAmount+shippingAmount,is_loan:d.entry_type==="income"&&d.category==="loan",transaction_date:d.transaction_date,description:d.description.trim(),counterparty:d.counterparty.trim()||null,item_reference:d.item_reference.trim()||null,order_number:d.entry_type==="expense"?(d.order_number||"").trim()||null:null};
  $("#finance-submit").disabled=true;$("#finance-status").textContent="Gemmer…";
  const result=d.id?await db.from("finance_transactions").update(payload).eq("id",d.id):await db.from("finance_transactions").insert(payload);
  $("#finance-submit").disabled=false;
  if(result.error){$("#finance-status").textContent=result.error.message;return}
  toast(d.id?"Registreringen er opdateret":"Registreringen er gemt");$("#finance-cancel").click();await financeRefresh();
 };
}
async function initAdmin(){
 const locked=$("#admin-locked"),content=$("#admin-content");
 if(!db){locked.classList.remove("hidden");locked.innerHTML='<div class="admin-login-card"><h2>Supabase er ikke <span class="accent">tilsluttet.</span></h2><p class="muted">Udfyld Supabase-oplysningerne i config.js, og kør supabase-setup.sql i Supabase SQL Editor.</p></div>';return}
 if(!(await isAdmin())){locked.classList.remove("hidden");const loginForm=$("#admin-login-form");loginForm?.addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(loginForm));const {error}=await db.auth.signInWithPassword({email:d.email,password:d.password});if(error){setStatus(loginForm,error.message,true);return}if(!(await isAdmin())){await db.auth.signOut();setStatus(loginForm,"Denne konto har ikke administratoradgang til PIPEWORKS.",true);return}location.reload()});return}
 content.classList.remove("hidden");initFinance();
 $$("[data-admin-tab]").forEach(a=>a.addEventListener("click",()=>adminTab(a.dataset.adminTab)));
 $$("[data-jump]").forEach(b=>b.onclick=()=>adminTab(b.dataset.jump));
 $("#refresh-admin").onclick=adminRefresh;
 $("#logout-button").onclick=async e=>{e.preventDefault();await db.auth.signOut();location.reload()};
 $("#show-product-form").onclick=()=>$("#admin-product-form").classList.remove("hidden");
 $("#cancel-product-form").onclick=()=>$("#admin-product-form").classList.add("hidden");
 $("#admin-product-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,d=Object.fromEntries(new FormData(form));try{const selectedImages=[...form.elements.images.files];if(selectedImages.length>12)throw new Error("Du kan højst vælge 12 billeder pr. produkt.");const image_urls=[];for(const file of selectedImages){if(!file.type.startsWith("image/"))throw new Error("Kun billedfiler er tilladt.");if(file.size>5*1024*1024)throw new Error("Hvert billede må højst fylde 5 MB.");const safeName=file.name.replace(/[^a-z0-9.-]/gi,"");const path=`products/${crypto.randomUUID()}-${safeName}`;const {error:uploadError}=await db.storage.from(PRODUCT_BUCKET).upload(path,file,{contentType:file.type});if(uploadError)throw uploadError;image_urls.push(db.storage.from(PRODUCT_BUCKET).getPublicUrl(path).data.publicUrl)}const image_url=image_urls[0]||null;
 const payload={title:d.title,price:Number(d.price),brand:d.brand,model:d.model,engine_type:d.engine_type,condition:d.condition,status:d.status,dba_url:d.dba_url||null,location:d.location||"Kokkedal",description:d.description,image_url,image_urls};
 const {data,error}=await db.from("products").insert(payload).select().single();if(error)throw error;
 const fitments=d.fitments.split(",").map(x=>x.trim()).filter(Boolean);if(fitments.length){const {error:fitErr}=await db.from("product_fitments").insert(fitments.map(f=>({product_id:data.id,fitment_label:f})));if(fitErr)throw fitErr}
 form.reset();form.classList.add("hidden");toast("Produkt tilføjet");await adminRefresh();
 }catch(err){$("[data-admin-status]",form).textContent=err.message;}}
  await Promise.allSettled([adminRefresh(),financeRefresh()]);
}
function boot(){
 initNav();if("serviceWorker" in navigator && location.protocol!=="file:"){navigator.serviceWorker.register("service-worker.js").catch(err=>console.warn("Service worker kunne ikke registreres",err));}const page=document.body.dataset.page;
 if(page==="index"){initHome();initContact();}if(page==="request")initRequest();if(page==="sell")initSell();if(page==="freshen")initFreshen();if(page==="marketplace")initMarketplace();if(page==="product")initProduct();if(page==="wishlist")initWishlist();if(page==="portfolio")initPortfolio();if(page==="admin")initAdmin();
 
}
document.addEventListener("DOMContentLoaded",boot);
