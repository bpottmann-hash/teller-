import { lazy, Suspense, useEffect, useState } from 'react';
import { BookOpen, ChartLine, Home, User } from 'lucide-react';
import Onboarding from './components/Onboarding';
import ProfileView from './components/ProfileView';
import { RecipeDetail, RecipeList } from './components/Recipes';
import Today from './components/Today';
import { ToastHost } from './components/ui';
import type { Recipe } from './lib/recipes';
import { useAppState } from './lib/store';
import { applyUpdate, useNeedRefresh } from './lib/update';

// Diagramm-Bibliothek erst laden, wenn „Fortschritt“ geöffnet wird
const Progress = lazy(() => import('./components/Progress'));

type Tab = 'heute' | 'rezepte' | 'fortschritt' | 'profil';

export default function App() {
  const { profile } = useAppState();
  const [tab, setTab] = useState<Tab>('heute');
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [editing, setEditing] = useState(false);
  const needRefresh = useNeedRefresh();

  useEffect(() => { window.scrollTo(0, 0); }, [tab, recipe]);

  if (!profile || editing) {
    return (
      <div className="app" style={{ paddingBottom: 0 }}>
        <ToastHost />
        <Onboarding initial={profile} onDone={() => { setEditing(false); setTab('heute'); }} />
      </div>
    );
  }

  const open = (r: Recipe) => setRecipe(r);
  const tabs: [Tab, string, typeof Home][] = [['heute', 'Heute', Home], ['rezepte', 'Rezepte', BookOpen], ['fortschritt', 'Fortschritt', ChartLine], ['profil', 'Profil', User]];

  return (
    <div className="app">
      <main>
      {recipe ? (
        <RecipeDetail recipe={recipe} profile={profile} onBack={() => setRecipe(null)} />
      ) : tab === 'heute' ? (
        <Today profile={profile} onOpenRecipe={open} />
      ) : tab === 'rezepte' ? (
        <RecipeList onOpen={open} />
      ) : tab === 'fortschritt' ? (
        <Suspense fallback={<div className="page"><h1 className="page-title">Fortschritt</h1></div>}><Progress profile={profile} /></Suspense>
      ) : (
        <ProfileView profile={profile} onEdit={() => setEditing(true)} />
      )}
      </main>
      <nav className="tabbar" aria-label="Hauptmenü">
        <div className="tabbar-inner">
          {tabs.map(([k, l, Icon]) => (
            <button key={k} className={`tab ${tab === k && !recipe ? 'on' : ''}`} aria-current={tab === k && !recipe ? 'page' : undefined} onClick={() => { setRecipe(null); setTab(k); }}>
              <Icon size={22} strokeWidth={tab === k && !recipe ? 2.4 : 1.8} aria-hidden="true" />
              {l}
            </button>
          ))}
        </div>
      </nav>
      <ToastHost />
      {needRefresh && (
        <div className="update-bar" role="status">
          <span className="grow">Neue Version von Teller ist da.</span>
          <button onClick={() => applyUpdate()}>Jetzt laden</button>
        </div>
      )}
    </div>
  );
}
