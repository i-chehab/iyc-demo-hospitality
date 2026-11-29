import Link from "next/link";
import { LOCALE_STORAGE_KEY } from "@/lib/site";

/** Language gateway: remembers the last language, else follows the browser, else English. */
const script = `(function(){try{var s=null;try{s=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)})}catch(e){}
var l=s==='ar'||s==='en'?s:((navigator.languages||[navigator.language||'en']).some(function(x){return /^ar\\b/i.test(x)})?'ar':'en');
location.replace('/'+l+'/'+location.search+location.hash)}catch(e){location.replace('/en/')}})();`;

export default function Gateway() {
  return (
    <main className="gateway">
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <noscript>
        <meta httpEquiv="refresh" content="0; url=/en/" />
      </noscript>
      <p className="gateway__brand">Aelvora · إيلفورا</p>
      <p>
        <Link href="/en/" hrefLang="en">English</Link> · <Link href="/ar/" hrefLang="ar" lang="ar">العربية</Link>
      </p>
      <p className="muted">IYC concept demo — fictional resort · <span lang="ar" dir="rtl">عرض مفاهيمي من IYC — منتجع خيالي</span></p>
    </main>
  );
}
