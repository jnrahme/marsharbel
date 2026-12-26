/* A choice of language stands in a navigation block. In the text hreflang only says that the page behind a link is in English. */
document.addEventListener("click",function(e){
  var a=e.target&&e.target.closest?e.target.closest("nav a[hreflang]"):null;
  if(!a)return;
  var l=(a.getAttribute("hreflang")||"").toLowerCase();
  if(l==="x-default")l="en";
  try{localStorage.setItem("sc_lang_pref",l);localStorage.setItem("sc_last_explicit_language",l)}catch(_){}
});
