import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { BTN_PRIMARY } from '../styles/theme';
import { formatDate } from '../utils/format';

export function BlogPage() {
  const { catalog } = useHospital();
  const { route, navigate } = useRouter();
  const [selectedId, setSelectedId] = useState(route.params.article || '');
  const [category, setCategory] = useState('All');

  const articles = catalog?.articles || [];
  const categories = ['All', ...Array.from(new Set(articles.map((a) => a.category)))];
  const activeArticle = articles.find((a) => a.articleId === (route.params.article || selectedId));

  if (activeArticle) {
    return (
      <article className="bg-white py-12 lg:py-16">
        <PageMeta title={activeArticle.title} description={activeArticle.excerpt} />
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => {
              setSelectedId('');
              navigate('/blog');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-clinical-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Health Articles</span>
          </button>

          <p className="mt-6 text-xs text-ink-500">
            {activeArticle.category} <span aria-hidden="true">·</span> {formatDate(activeArticle.publishedDate)}{' '}
            <span aria-hidden="true">·</span> {activeArticle.readTime}
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-tight text-ink-900 sm:text-4xl">
            {activeArticle.title}
          </h1>
          <p className="mt-3 text-sm text-ink-600">
            By <span className="font-medium text-ink-900">{activeArticle.authorName}</span>, {activeArticle.authorRole}
          </p>

          <div className="mt-8 space-y-5 border-t border-line-200 pt-8 text-base leading-relaxed text-ink-700">
            {activeArticle.content.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <div className="mt-12 rounded-2xl border border-line-200 bg-surface-50 p-6">
            <h2 className="font-display text-base font-semibold text-ink-900">Have questions about this topic?</h2>
            <p className="mt-1.5 text-sm text-ink-600">
              Educational articles cannot replace an in-person clinical evaluation. Book a visit with our specialists for personalized guidance.
            </p>
            <button type="button" onClick={() => navigate('/book')} className={`${BTN_PRIMARY} mt-4`}>
              Book an Appointment
            </button>
          </div>
        </div>
      </article>
    );
  }

  const visible = category === 'All' ? articles : articles.filter((a) => a.category === category);

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Health Blog & Medical Articles"
        description="Read practical preventive healthcare articles, test preparation checklists, and wellness tips authored by Niramaya Hospital doctors."
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-clinical-700">Health Library</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            Health Tips & Medical Articles
          </h1>
          <p className="mt-3 text-base text-ink-600">
            Clear, plain-language preventive health guides reviewed by our department consultants.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-1.5 border-t border-b border-line-200 py-4">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-clinical-600 text-white'
                  : 'bg-surface-50 text-ink-700 hover:bg-surface-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-2">
          {visible.map((art) => (
            <article key={art.articleId} className="flex flex-col justify-between border-b border-line-200 pb-8">
              <div>
                <p className="text-xs text-ink-500">
                  {art.category} <span aria-hidden="true">·</span> {formatDate(art.publishedDate)}{' '}
                  <span aria-hidden="true">·</span> {art.readTime}
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold text-ink-900">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(art.articleId);
                      navigate('/blog', { article: art.articleId });
                    }}
                    className="text-left hover:text-clinical-700"
                  >
                    {art.title}
                  </button>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">{art.excerpt}</p>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs">
                <span className="text-ink-600">
                  <strong className="font-medium text-ink-900">{art.authorName}</strong> · {art.authorRole}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(art.articleId);
                    navigate('/blog', { article: art.articleId });
                  }}
                  className="inline-flex items-center gap-1 font-medium text-clinical-700 hover:underline whitespace-nowrap"
                >
                  Read <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
