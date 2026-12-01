// Presentation fixtures, not real customer reviews, news or service promises.
// Admin integration can replace these records; never infer a verified purchase from a sample.
window.DigioneCommunityData = {
  reviews: [
    { id: "review-1", name: "Aysel Məmmədova", date: "2026-11-27", rating: 5, text: "Məhsulların səliqəli düzülüşü çox xoşuma gəldi. Axtardığım oyun kartını tapmaq və qiymətləri müqayisə etmək rahatdır.", active: true, status: "published", isSample: true, order: 10 },
    { id: "review-2", name: "Murad Əliyev", date: "2026-11-26", rating: 5, text: "Sadə və aydın interfeysdir. Sevdiyim məhsulları bəyənilənlərə əlavə edib sonra bir yerdə nəzərdən keçirə bilirəm.", active: true, status: "published", isSample: true, order: 20 },
    { id: "review-3", name: "Nərmin Həsənli", date: "2026-11-24", rating: 4, text: "Mobil görünüş çox rahatdır. Kateqoriyalar arasında keçid etmək və uyğun hədiyyə kartını seçmək asandır.", active: true, status: "published", isSample: true, order: 30 },
    { id: "review-4", name: "Elvin Rzayev", date: "2026-11-22", rating: 5, text: "Gecə rejimi və kompakt məhsul kartları əla düşünülüb. Qiymətin və satış sayının bir baxışda görünməsi xoşuma gəldi.", active: true, status: "published", isSample: true, order: 40 },
    { id: "review-5", name: "Ləman Quliyeva", date: "2026-11-20", rating: 5, text: "Məhsul seçimi aydın təqdim olunur. Endirimli təkliflərə ayrıca baxmaq və səbəti redaktə etmək rahatdır.", active: true, status: "published", isSample: true, order: 50 },
    { id: "review-6", name: "Tural İbrahimov", date: "2026-11-18", rating: 4, text: "Saytın geniş görünüşünü bəyəndim. Steam kartlarını qiymətə görə sıralamaq seçim etməyi xeyli asanlaşdırır.", active: true, status: "published", isSample: true, order: 60 },
    { id: "review-7", name: "Fidan Əhmədova", date: "2026-11-16", rating: 5, text: "Dizayn göz yormur, hər şey öz yerindədir. Bəyəndiyim məhsulların səhifə yenilənəndə yadda qalması faydalıdır.", active: true, status: "published", isSample: true, order: 70 },
    { id: "review-8", name: "Orxan Səfərov", date: "2026-11-14", rating: 5, text: "Rəqəmsal məhsulları eyni ünvanda görmək yaxşı fikirdir. Axtarış və kateqoriya filtrləri ilə istədiyim məhsulu tez tapdım.", active: true, status: "published", isSample: true, order: 80 }
  ],
  news: [
    { id: "steam-endirimleri", title: "Steam endirimləri başladı!", category: "Oyun dünyası", date: "2026-11-27", image: "assets/images/products/steam-800.webp", imageAlt: "Mavi işıqlı rəqəmsal oyun kartı illüstrasiyası", excerpt: "Oyun siyahını yeniləmək üçün kiçik bir bələdçi: seçimlərini planlaşdır, qiymətləri müqayisə et və büdcəni müəyyənləşdir.", body: ["Bu, xəbər bölməsinin görünüşünü nümayiş etdirmək üçün hazırlanmış nümunə məqalədir. Başlıq real Steam kampaniyasının başlandığını bildirmir.", "Oyun seçərkən əvvəlcə arzu siyahını nəzərdən keçir, məhsulun regionunu və hesabınla uyğunluğunu yoxla. Büdcəni əvvəlcədən müəyyənləşdirmək seçim etməyi asanlaşdırır.", "Həqiqi kampaniya tarixləri, qiymətlər və şərtlər yayımlanmadan əvvəl rəsmi mənbədən yoxlanılmalıdır. Buradakı mətn və şəkil test məqsədi daşıyır."], categoryId: "steam", active: true, status: "published", isSample: true, order: 10 },
    { id: "pubg-yeni-movsum", title: "PUBG Mobile yeni mövsüm yenilikləri.", category: "PUBG Mobile", date: "2026-11-25", image: "assets/images/products/pubg-800.webp", imageAlt: "Qızılı işıqlı oyun personajı illüstrasiyası", excerpt: "Yeni mövsümə hazırlaşarkən diqqət edə biləcəyin məqamlar və oyun hesabın üçün faydalı seçimlər.", body: ["Bu məqalə nümunə xəbərdir. Heç bir real mövsümün tarixi, xüsusiyyəti və ya oyun yeniləməsi barədə təsdiqlənmiş məlumat təqdim etmir.", "Yeni mövsümə başlamazdan əvvəl oyunun rəsmi elanlarını oxumaq, tətbiqi yeniləmək və hesab təhlükəsizliyini yoxlamaq faydalıdır. UC seçərkən məhsulun hesabın və regionunla uyğunluğunu nəzərdən keçir.", "Nümunə kataloqumuzda fərqli UC paketlərinin təqdimatını görə bilərsən. Real alış və çatdırılma xidmətləri bu prototipdə aktiv deyil."], categoryId: "pubg", active: true, status: "published", isSample: true, order: 20 },
    { id: "suni-intellekt-yenilikleri", title: "Süni intellekt dünyasında son yeniliklər.", category: "Texnologiya", date: "2026-11-23", image: "assets/images/community/ai-news-960.webp", srcset: "assets/images/community/ai-news-480.webp 480w, assets/images/community/ai-news-960.webp 960w, assets/images/community/ai-news-1600.webp 1600w", imageAlt: "Şüşə kürənin daxilində bənövşəyi və mavi neyron şəbəkəsi", excerpt: "Yaradıcılıq, araşdırma və gündəlik işlər üçün süni intellekt alətlərinə fərqli bir baxış.", body: ["Bu, redaksiya dizaynı üçün hazırlanmış nümunə məqalədir. Konkret xidmətin yeni funksiyası və ya cari abunə şərtləri barədə xəbər deyil.", "Süni intellekt aləti seçərkən əsas işini müəyyənləşdir: mətn yazmaq, məlumat araşdırmaq, şəkil yaratmaq və ya ideyaları nizamlamaq. Hər xidmətin imkanları və istifadə şərtləri fərqlənir.", "Abunəlik seçməzdən əvvəl rəsmi məhsul səhifəsində cari planı və məxfilik şərtlərini yoxla. Digione kataloqundakı məhsullar və qiymətlər hələlik test məlumatlarıdır."], categoryId: "ai", active: true, status: "published", isSample: true, order: 30 }
  ],
  benefits: [
    { id: "delivery", icon: "zap", title: "Sürətli çatdırılma", text: "Rəqəmsal məhsuluna rahat çıxış üçün düşünülmüş alış axını.", active: false, order: 10 },
    { id: "payment", icon: "shield-check", title: "Təhlükəsiz ödəniş", text: "Ödəniş inteqrasiyası üçün aydın və nəzarət edilən proses.", active: false, order: 20 },
    { id: "prices", icon: "badge-percent", title: "Sərfəli qiymətlər", eyebrow: "DAHA AĞILLI SEÇİM", text: "Sevdiyin rəqəmsal məhsulları müqayisə et, təklifləri bir yerdə gör və büdcənə uyğun seçimi tap.", linkLabel: "Təklifləri kəşf et", href: "endirimler.html", tone: "blue", active: true, order: 30 },
    { id: "bonus", icon: "gift", title: "Bonus sistemi", eyebrow: "SEÇİMİNƏ ƏLAVƏ DƏYƏR", text: "Məhsulların bonus göstəricilərinə bax və gələcək bonus sisteminin necə işləyəcəyini əvvəlcədən tanı.", linkLabel: "Bonusları tanı", href: "melumat.html?topic=bonus", tone: "mint", active: true, order: 40 },
    { id: "support", icon: "headset", title: "Müştəri dəstəyi", eyebrow: "HƏR SUALA BİR İSTİQAMƏT", text: "Alış addımlarını aydınlaşdır, tez-tez verilən sualları nəzərdən keçir və əlaqə məlumatlarını rahat tap.", linkLabel: "Suallara nəzər sal", href: "./#faq", tone: "slate", active: true, order: 50 },
    { id: "quality", icon: "package-check", title: "Keyfiyyətli məhsullar", text: "Məhsul məlumatları və uyğunluq şərtləri bir baxışda.", active: false, order: 60 }
  ],
  faq: [
    { id: "buy", question: "Məhsulu necə ala bilərəm?", answer: "Məhsulu seçib səbət ikonuna kliklə. Bu nümunə saytda səbət yalnız brauzerində saxlanılır. Real ödəniş və sifariş yaratma xidməti hələ aktiv deyil.", active: true, order: 10 },
    { id: "payment", question: "Hansı ödəniş üsulları mövcuddur?", answer: "Ödəniş inteqrasiyası hələ əlavə edilməyib. Dəstəklənən üsullar xidmət işə düşdükdən və təsdiqləndikdən sonra burada göstəriləcək.", active: true, order: 20 },
    { id: "delivery", question: "Məhsulum nə vaxt çatdırılacaq?", answer: "Bu prototipdə real çatdırılma aparılmır. Çatdırılma müddəti və qaydaları xidmət aktivləşəndə hər məhsul üçün ayrıca dərc ediləcək.", active: true, order: 30 },
    { id: "bonus", question: "Bonus sistemi necə işləyir?", answer: "Kartlarda göstərilən bonuslar nümunədir və real balansa çevrilmir. Xal toplama, istifadə və etibarlılıq qaydaları bonus xidməti istifadəyə verilməzdən əvvəl açıqlanacaq.", active: true, order: 40 },
    { id: "orders", question: "Sifarişimi necə izləyə bilərəm?", answer: "Sifariş tarixçəsi gələcəkdə şəxsi hesabda olacaq. Hazırda qeydiyyat və sifariş backend-i qoşulmadığı üçün real sifariş və izləmə nömrəsi yaradılmır.", active: true, order: 50 },
    { id: "returns", question: "Məhsulu geri qaytara bilərəm?", answer: "Yekun geri qaytarma qaydaları hələ dərc edilməyib. Real satış açılmamışdan əvvəl məhsula aid şərtlər ayrıca təqdim ediləcək; bu nümunə cavab qaytarma vədi deyil.", active: true, order: 60 },
    { id: "contact", question: "Müştəri dəstəyi ilə necə əlaqə saxlaya bilərəm?", answer: "Əlaqə bölməsində hazırda yalnız açıq şəkildə işarələnmiş nümunə məlumatlar var. Rəsmi əlaqə kanalları və canlı dəstək hələ aktivləşdirilməyib.", active: true, order: 70 },
    { id: "account", question: "Hesabımı necə yarada bilərəm?", answer: "Qeydiyyat və giriş xidməti hələ aktiv deyil. Backend inteqrasiyasından sonra hesab yaratmaq və təsdiqlənmiş hesabla rəy göndərmək mümkün olacaq.", active: true, order: 80 }
  ],
  footer: {
    about: "Oyunlardan rəqəmsal alətlərə — dünyanı bir ünvanda kəşf et. Seçim sənin, istiqamət Digione.",
    socials: [
      { name: "Instagram", icon: "camera", url: null }, { name: "TikTok", icon: "music-2", url: null },
      { name: "Telegram", icon: "send", url: null }, { name: "Discord", icon: "messages-square", url: null },
      { name: "WhatsApp", icon: "message-circle", url: null }
    ],
    columns: [
      { id: "categories", title: "Kateqoriyalar", links: [
        { label: "PUBG Mobile", href: "kateqoriya.html?category=pubg" }, { label: "PlayStation", href: "kateqoriya.html?category=playstation" },
        { label: "Steam", href: "kateqoriya.html?category=steam" }, { label: "Süni intellekt", href: "kateqoriya.html?category=ai" },
        { label: "Valorant", href: "kateqoriya.html?category=valorant" }, { label: "Hədiyyə kartları", href: "kateqoriya.html?category=gifts" }, { label: "Bütün məhsullar", href: "./#all-products" }
      ] },
      { id: "quick", title: "Sürətli keçidlər", links: [
        { label: "Ana səhifə", href: "./" }, { label: "Endirimlər", href: "endirimler.html" },
        { label: "Populyar məhsullar", href: "populyar.html" }, { label: "Xəbərlər", href: "xeberler.html" },
        { label: "Haqqımızda", href: "melumat.html?topic=about" }, { label: "Əlaqə", href: "melumat.html?topic=contact" }
      ] },
      { id: "services", title: "Müştəri xidmətləri", links: [
        { label: "Sifarişlərim", href: "melumat.html?topic=orders" }, { label: "Bonuslarım", href: "melumat.html?topic=bonus" },
        { label: "Bəyəndiklərim", action: "favorites" }, { label: "Tez-tez verilən suallar", href: "./#faq" },
        { label: "İstifadə şərtləri", href: "melumat.html?topic=terms" }, { label: "Məxfilik siyasəti", href: "melumat.html?topic=privacy" },
        { label: "Geri qaytarma qaydaları", href: "melumat.html?topic=returns" }
      ] }
    ],
    contact: { isSample: true, email: "info@digione.example", phone: "+994 XX XXX XX XX", hours: "B.e. – Şənbə, 09:00–18:00" },
    // Populate only with payment methods actually enabled by the production backend.
    payments: []
  },
  pages: {
    about: { icon: "layers-2", title: "Haqqımızda", subtitle: "Rəqəmsal dünyan, bir ünvanda.", paragraphs: ["Digione.az oyun valyutalarını, hədiyyə kartlarını və rəqəmsal alətləri bir araya gətirən platforma konsepsiyasıdır.", "Hazırda gördüyün sayt işlək interfeys prototipidir. Kataloq, qiymətlər, satış sayları, xəbərlər və rəylər nümunə məlumatlarıdır. Səbət və bəyənilənlər bu brauzerdə saxlanılır.", "Real satış, ödəniş, qeydiyyat və çatdırılma xidmətləri hələ işə salınmayıb."] },
    contact: { icon: "headset", title: "Bizimlə əlaqə", subtitle: "Əlaqə kanalları hazırlanır.", paragraphs: ["Rəsmi əlaqə məlumatları hələ əlavə edilməyib. Aşağıdakı dəyərlər yalnız dizayn nümunəsidir və işlək əlaqə kanalları deyil.", "E-poçt: info@digione.example · Telefon: +994 XX XXX XX XX", "Nümunə iş saatları: B.e. – Şənbə, 09:00–18:00. Canlı dəstək xidməti hələ aktiv deyil."] },
    orders: { icon: "shopping-bag", title: "Sifarişlərim", subtitle: "Sifariş tarixçəsi üçün şəxsi hesab tələb olunur.", paragraphs: ["Qeydiyyat və sifariş xidməti hələ aktiv deyil. Bu səbəbdən hazırda real sifariş tarixçəsi göstərilmir.", "Ana səhifədəki lokal səbətdən istifadə edə bilərsən. Səbətə əlavə etmək real sifariş yaratmır və ödəniş aparmır."] },
    bonus: { icon: "gift", title: "Bonuslarım", subtitle: "Hər seçimə əlavə dəyər.", paragraphs: ["Bonus sistemi hazırda dizayn nümunəsidir. Göstərilən xallar real bonus balansı deyil və istifadə edilə bilməz.", "Şəxsi hesab, xal toplama və istifadə qaydaları xidmət aktivləşəndə əlavə ediləcək."] },
    terms: { icon: "info", title: "İstifadə şərtləri", subtitle: "Yekun sənəd hələ dərc edilməyib.", paragraphs: ["Bu səhifə gələcək istifadə şərtləri üçün ayrılıb. Hazırda satış və ödəniş xidməti aktiv deyil.", "Xidmət istifadəyə verilməzdən əvvəl yekun qaydalar və operatorun rəsmi məlumatları burada dərc ediləcək."] },
    privacy: { icon: "shield-check", title: "Məxfilik siyasəti", subtitle: "Yekun məxfilik sənədi hazırlanır.", paragraphs: ["Bu prototip səbət və bəyənilən məhsulları digione-shop-v1, görünüş seçimini isə digione-theme açarı ilə brauzerin localStorage yaddaşında saxlayır.", "Rəy və abunəlik formaları backend qoşulmadan məlumat göndərmir və e-poçtunu yadda saxlamır. Brauzerin sayt məlumatlarını təmizləməklə lokal seçimləri silə bilərsən.", "Xidmətlər aktivləşməzdən əvvəl yekun məxfilik siyasəti və məlumatların emalı şərtləri dərc ediləcək."] },
    returns: { icon: "arrow-left", title: "Geri qaytarma qaydaları", subtitle: "Yekun qaydalar hələ dərc edilməyib.", paragraphs: ["Bu prototipdə real alış və ödəniş aparılmır. Məhsullar üçün yekun geri qaytarma və ləğv şərtləri hələ müəyyənləşdirilməyib.", "Real satış istifadəyə verilməzdən əvvəl tətbiq olunan qaydalar burada və məhsul səhifələrində təqdim ediləcək."] }
  }
};
