/* A choice of language stands in a navigation block. In the text hreflang only says that the page behind a link is in English,
   and so it does in the menu of a translated page: a link that offers a language names itself in it and carries lang too,
   or it stands in the list of languages. */
document.addEventListener("click",function(e){
  var a=e.target&&e.target.closest?e.target.closest("nav a[hreflang]"):null;
  if(!a)return;
  var l=(a.getAttribute("hreflang")||"").toLowerCase();
  if(l==="x-default")l="en";
  if(l==="en"&&document.documentElement.lang!=="en"&&a.lang!=="en"&&!a.closest(".locale-nav"))return;
  try{localStorage.setItem("sc_lang_pref",l);localStorage.setItem("sc_last_explicit_language",l)}catch(_){}
});
