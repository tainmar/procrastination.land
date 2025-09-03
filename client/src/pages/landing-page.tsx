import { Button } from "@/components/ui/button";

export default function LandingPage() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-6xl font-bold text-gray-900 dark:text-white mb-6">
            Welcome to{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
              ProcrastiNation
            </span>
          </h1>
          
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 leading-relaxed">
            The ultimate collection of time-wasting websites for when you should be doing something else.
            Discover, explore, and procrastinate with purpose.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
            <Button 
              onClick={handleLogin}
              size="lg" 
              className="px-8 py-4 text-lg font-semibold bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white border-0"
            >
              Log In to Start Procrastinating
            </Button>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 text-center">
            <div className="p-6">
              <div className="text-4xl mb-4">🌟</div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900 dark:text-white">
                Curated Collection
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Hand-picked websites that are perfect for procrastination
              </p>
            </div>
            
            <div className="p-6">
              <div className="text-4xl mb-4">⏰</div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900 dark:text-white">
                Time Estimates
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Know exactly how much time you'll waste before you start
              </p>
            </div>
            
            <div className="p-6">
              <div className="text-4xl mb-4">🎯</div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900 dark:text-white">
                Smart Categories
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Find the perfect procrastination tool for your mood
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}