const data={
  down:'<path d="m6.5 9 5.5 5.5L17.5 9"/>',
  left:'<path d="m14.5 5-7 7 7 7"/>',
  right:'<path d="m9.5 5 7 7-7 7"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3.3"/>',
  play:'<path d="M6 4v16l13-8z" fill="currentColor"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.4 2.4c-1 .65-1.7.94-1.7 2.05M12 16.8h.01" stroke-width="2"/>',
  sound:'<path d="M11.5 4.7 6 9H2.5v6H6l5.5 4.3V4.7zM15 8.5q3.2 3.5 0 7m3-10q6 6.5 0 13"/>',
  mute:'<path d="M11.5 4.7 6 9H2.5v6H6l5.5 4.3V4.7zM16 9l6 6m-6 0 6-6"/>',
  settings:'<circle cx="12" cy="12" r="3.1"/><path d="m9.3 4 .7-2h4l.7 2 2.1 1.1 2.3-.3 2 3.5-1.4 1.8v3.8l1.4 1.8-2 3.5-2.3-.3-2.1 1.1-.7 2h-4l-.7-2-2.1-1.1-2.3.3-2-3.5 1.4-1.8v-3.8L2.9 8.3l2-3.5 2.3.3z"/>',
  table:'<path d="M2 15.5v-2l4-7h12l4 7v2H2ZM2 13.5h20M4 16v2m16-2v2M8 9.6h.1m6.5 1h.1"/>',
  top:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M5 8h.15M12 7v.6M18.8 8h.15M5 16h.15M12 16.4v.6m6.8-1h.15"/>',
  cue:'<circle cx="12" cy="10" r="6.5"/><path d="M12 11.3v10M9.9 21.3l1.1-8.5m3.1 8.5L13 12.8M3 16.5h2.7m12.6 0H21"/>',
  move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-27 12 12)"/><circle cx="12" cy="12" r="2"/><path d="m14.5 17.2-3.6.9.9-3.4"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 2v8H5m7 0h7"/>',
  zoom:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
  target:'<circle cx="12" cy="12" r="7.7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
  level:'<path d="M2 18h20M3 15 20 6m-7 4.3a11 11 0 0 1 2 4.7"/>',
  rewind:'<path d="M4 10a8.2 8.2 0 1 1 1.4 7.1M4 4v6h6"/>',
  next:'<path d="m3 5 9 7-9 7zm9 0 9 7-9 7z"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6.9 5 0 0 1 14 0v1M16 5a3.4 3.4 0 0 1 0 6.6M18 14a6 5 0 0 1 4 5.5"/>',
  bot:'<rect x="2" y="4.5" width="20" height="13" rx="2.5"/><path d="M8 21h8m-4-3v3"/>',
  rack:'<path d="M10.1 4.5a2.25 2.25 0 0 1 3.8 0l7.4 12.8a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3Z"/><circle cx="12" cy="10" r="1.25"/><circle cx="9.1" cy="15" r="1.25"/><circle cx="14.9" cy="15" r="1.25"/>',
  history:'<path d="M3 12a9 9 0 1 0 2.9-6.6L3 8M3 3v5h5M12 7v5l3 2"/>',
  safety:'<path d="m12 2 8 3v6q0 6-8 11-8-5-8-11V5zM8 12l3 3 5-6"/>',
  full:'<path d="M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6"/>'
};
export function icon(name,size=20){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+data[name]+'</svg>';
}
export function install(root=document){
  root.querySelectorAll('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon,e.dataset.size||20);});
}
