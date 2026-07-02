import { useState } from 'react';
import { drawLottery } from '../../../controllers/adminController';
import { useToast } from '../../../contexts/ToastContext';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';

const LotteryDrawView = () => {
    const { toast } = useToast();
    const { width, height } = useWindowSize(); // For confetti
    const [tier, setTier] = useState('Gold');
    const [isDrawing, setIsDrawing] = useState(false);
    const [winner, setWinner] = useState<any>(null);
    const [showConfetti, setShowConfetti] = useState(false);

    const handleDraw = async () => {
        setIsDrawing(true);
        setWinner(null);
        setShowConfetti(false);

        try {
            // Simulation of "shuffling" delay
            await new Promise(resolve => setTimeout(resolve, 2000));

            const result = await drawLottery(tier);
            setWinner(result.winner);
            setShowConfetti(true);
            toast.success(result.message);

            // Stop confetti after 7 seconds
            setTimeout(() => setShowConfetti(false), 7000);

        } catch (error: any) {
            console.error("Lottery Error", error);
            const msg = error.response?.data?.message || "Lottery draw failed";
            toast.error(msg);
        } finally {
            setIsDrawing(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4 relative overflow-hidden">
            {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} />}

            {/* Header */}
            <div className="text-center mb-10 z-10">
                <h1 className="text-4xl font-bold text-gray-900 mb-2">🎁 Donor Lottery System</h1>
                <p className="text-gray-600">Select a tier and randomly reward a top donor!</p>
            </div>

            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden z-10 transition-all duration-300">
                <div className="p-8">

                    {/* Tier Selection */}
                    <div className="mb-8">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Reward Tier</label>
                        <div className="grid grid-cols-2 gap-3">
                            {['Bronze', 'Silver', 'Gold', 'Platinum'].map((t) => (
                                <button
                                    key={t}
                                    onClick={() => setTier(t)}
                                    className={`py-2 px-4 rounded-xl border-2 font-bold transition-all ${tier === t
                                            ? 'border-primary bg-primary/5 text-primary scale-105 shadow-sm'
                                            : 'border-gray-100 text-gray-500 hover:border-gray-200'
                                        }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-gray-400 mt-2 text-center">
                            {tier === 'Bronze' && 'Min. 1 Donation'}
                            {tier === 'Silver' && 'Min. 3 Donations'}
                            {tier === 'Gold' && 'Min. 5 Donations'}
                            {tier === 'Platinum' && 'Min. 10 Donations'}
                        </p>
                    </div>

                    {/* Draw Button / Spinner */}
                    <div className="flex justify-center mb-8">
                        <button
                            onClick={handleDraw}
                            disabled={isDrawing}
                            className={`
                        relative w-48 h-48 rounded-full border-8 border-white shadow-2xl flex items-center justify-center
                        transition-all duration-500
                        ${isDrawing ? 'bg-gray-100 scale-90' : 'bg-gradient-to-br from-red-500 to-rose-600 hover:scale-105 active:scale-95'}
                    `}
                        >
                            {isDrawing ? (
                                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-rose-500"></div>
                            ) : (
                                <div className="text-center text-white">
                                    <span className="text-5xl mb-1 block">🎲</span>
                                    <span className="font-bold text-xl uppercase tracking-wider">Draw</span>
                                </div>
                            )}
                        </button>
                    </div>

                    {/* Winner Reveal */}
                    {winner && (
                        <div className="animate-fade-in-up bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-6 border border-amber-100 text-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 -mt-2 -mr-2 bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-1 rounded-bl-lg">WINNER</div>

                            <div className="w-20 h-20 mx-auto rounded-full bg-white shadow-md p-1 mb-3">
                                <img
                                    src={winner.profilePicture || `https://ui-avatars.com/api/?name=${winner.fullName}&background=random`}
                                    alt="Winner"
                                    className="w-full h-full rounded-full object-cover"
                                />
                            </div>

                            <h3 className="text-xl font-bold text-gray-900">{winner.fullName}</h3>
                            <p className="text-amber-700 font-medium text-sm mb-1">{tier} Tier Winner</p>
                            <p className="text-gray-500 text-xs font-mono">{winner.fanNumber}</p>

                            <div className="mt-4 pt-4 border-t border-amber-100 grid grid-cols-2 gap-2 text-sm text-left">
                                <div>
                                    <span className="text-gray-400 text-xs block">Location</span>
                                    <span className="font-medium text-gray-700">{winner.address || winner.city || 'Unknown'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 text-xs block">Phone</span>
                                    <span className="font-medium text-gray-700">{winner.phone}</span>
                                </div>
                            </div>

                            <div className="mt-4 text-xs text-red-500 bg-red-50 p-2 rounded-lg">
                                Points have been reset to 0.
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LotteryDrawView;
