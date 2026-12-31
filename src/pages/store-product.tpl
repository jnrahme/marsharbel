<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  {{> analytics}}
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{{title}}</title>
  <meta name="description" content="{{description}}" />
  <meta name="robots" content="index,follow,max-image-preview:large" />
  <link rel="canonical" href="{{url}}" />
  {{> head-social "website" "{{title}}" "{{description}}" "{{url}}" "{{image}}" "{{title}}" "{{description}}" "{{image}}"}}
  {{> ld-webpage "{{title}}" "{{description}}" "{{url}}" "{{copy art home}}" "https://marsharbel.com/" "{{copy store crumb}}" "https://marsharbel.com/store" "{{name}}" "{{url}}"}}
  <meta property="og:locale" content="en_US" />
  <meta property="og:image:width" content="960" />
  <meta property="og:image:height" content="1200" />
  <meta property="og:image:alt" content="{{description}}" />
  <!-- hreflang:begin -->
  <link rel="alternate" hreflang="x-default" href="{{url}}" />
  <link rel="alternate" hreflang="en" href="{{url}}" />
  <!-- hreflang:end -->
  <link rel="icon" href="/favicon.ico" />
  <link rel="preconnect" href="https://aca2dx-ts.myshopify.com" crossorigin />
  {{> head-font-preloads-nested}}
  <link rel="stylesheet" href="/styles.css?v=20260922-1" />
  <link rel="stylesheet" href="/store-product.css?v=20261229-1" />
</head>
<body class="product-page">
  {{> skip-link}}
  {{> header-open-8-nested}}{{> primary-nav}}{{> header-close-1}}
  <main id="main-content" tabindex="-1" class="product" data-handle="{{handle}}" data-shows="{{shows}}">
    <nav aria-label="{{copy store-products breadcrumb}}" class="product-path">
      <ol>
        <li><a href="/">{{copy art home}}</a></li>
        <li><a href="/store">{{copy store crumb}}</a></li>
        <li><span aria-current="page">{{name}}</span></li>
      </ol>
    </nav>
    <div class="product-intro">
      <img class="product-shot" src="/media/store/shots/{{handle}}.webp" alt="{{description}}" width="960" height="1200" fetchpriority="high" />
      <div class="product-words">
        <h1>{{name}}</h1>
        <p class="product-about">{{about}}</p>
        <p class="product-price" role="status"></p>
        <p class="product-buy"><a href="/store#{{handle}}">{{copy store-products buy}}</a></p>
        <p class="product-ships">{{copy store tote.shipping}}</p>
        <ul class="product-sizes" hidden></ul>
        <p class="product-elsewhere"><a href="https://aca2dx-ts.myshopify.com/products/{{handle}}?utm_source=marsharbel&amp;utm_medium=referral&amp;utm_campaign=store&amp;utm_content={{handle}}" rel="nofollow noopener">{{copy store sheet.elsewhere}}</a></p>
      </div>
    </div>
    <section class="product-made" aria-labelledby="product-made">
      <div>
        <h2 id="product-made">{{copy store sheet.made-of}}</h2>
        <ul>
{{facts}}
        </ul>
        <p class="product-reading"><a href="{{devotion}}">{{reading}}</a></p>
      </div>
      <img class="product-shot" src="/media/store/shots/{{handle}}-2.webp" alt="{{detail}}" width="960" height="1200" loading="lazy" decoding="async" />
    </section>
    <section class="product-with" aria-labelledby="product-with">
      <h2 id="product-with">{{copy store sheet.with}}</h2>
      <ul>
{{related}}
      </ul>
    </section>
{{promises}}
  </main>
  <!-- What store-product.js says once the shop has answered. -->
  <template id="product-parts" data-product="Product" data-offer="Offer" data-seller="Organization" data-only="Default Title">
{{words}}
  </template>
  {{> footer-credit-a "Built for marsharbel.com."}}

  <script defer src="/app.js"></script>
  <script defer src="/global-audio-player.js"></script>
  <script defer src="/locale-routes.js"></script>
  <script defer src="/translate.js?v=20260922-1"></script>
  <script defer src="/nav.js?v=20260922-1"></script>
  <script defer src="/store-product.js?v=20261229-1"></script>
</body>
</html>
