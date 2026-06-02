import Nav from './components/Nav';
import HeroSection from './components/HeroSection';
import FeaturesSection from './components/FeaturesSection';
import AnalysisSection from './components/AnalysisSection';

export default function App() {
  return (
    <div className="bg-[#0a0a0a] min-h-screen">
      <Nav />
      <HeroSection />
      <FeaturesSection />
      <AnalysisSection />
    </div>
  );
}
