import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as fabric from 'fabric';

/**
 * Advanced DesignerCanvas Component
 * Built for MERN integration with Front/Back support, Image upload, and Text styling.
 */
const DesignerCanvas = () => {
    // Refs
    const canvasRef = useRef(null);
    const fabricCanvas = useRef(null);
    const fileInputRef = useRef(null);

    // Design State
    const [side, setSide] = useState('front'); // 'front' or 'back'
    const [color, setColor] = useState('white'); // 'white' or 'black'
    const [designs, setDesigns] = useState({
        front: { json: null, background: null },
        back: { json: null, background: null }
    });

    // Toolbar State
    const [textInput, setTextInput] = useState('');
    const [fontFamily, setFontFamily] = useState('Inter');
    const [fontSize, setFontSize] = useState(30);
    const [textColor, setTextColor] = useState('#000000');
    const [hasActiveObject, setHasActiveObject] = useState(false);

    // Order Info
    const [selectedSize, setSelectedSize] = useState('M');
    const [quantity, setQuantity] = useState(1);

    const fonts = ['Inter', 'Arial', 'Impact', 'Courier', 'Georgia', 'Comic Sans MS'];
    const sizes = ['S', 'M', 'L', 'XL', '2XL'];

    // Initialize Canvas
    useEffect(() => {
        const canvas = new fabric.Canvas(canvasRef.current, {
            width: 500,
            height: 600,
            backgroundColor: '#ffffff',
            preserveObjectStacking: true,
        });

        fabricCanvas.current = canvas;

        // Selection listeners
        const handleSelection = () => {
            const active = canvas.getActiveObject();
            setHasActiveObject(!!active);
            if (active && active.type === 'i-text') {
                setFontFamily(active.fontFamily);
                setTextColor(active.fill);
                setFontSize(active.fontSize);
            }
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', () => setHasActiveObject(false));

        // Initial background load
        updateBackground(color, side);

        return () => {
            canvas.dispose();
            fabricCanvas.current = null;
        };
    }, []);

    // Function to update background image
    const updateBackground = async (tshirtColor, tshirtSide) => {
        if (!fabricCanvas.current) return;
        const canvas = fabricCanvas.current;

        const imageUrl = `/${tshirtColor}-${tshirtSide}.png`;
        
        try {
            const img = await fabric.FabricImage.fromURL(imageUrl);
            
            // Adjust scale to fit canvas
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
            
            img.set({
                scaleX: scale,
                scaleY: scale,
                selectable: false,
                evented: false,
                originX: 'center',
                originY: 'center',
                left: canvas.width / 2,
                top: canvas.height / 2,
            });

            canvas.backgroundImage = img;
            canvas.renderAll();
        } catch (err) {
            console.error("Error loading background:", err);
        }
    };

    // Toggle Side (Front/Back)
    const toggleSide = async () => {
        if (!fabricCanvas.current) return;
        const canvas = fabricCanvas.current;

        // 1. Save current side's design
        const currentDesign = canvas.toJSON();
        const nextSide = side === 'front' ? 'back' : 'front';

        setDesigns(prev => ({
            ...prev,
            [side]: { json: currentDesign }
        }));

        // 2. Clear canvas and switch background
        canvas.clear();
        await updateBackground(color, nextSide);

        // 3. Load next side's design if it exists
        const savedDesign = designs[nextSide].json;
        if (savedDesign) {
            // Filter out the previous background if it was accidentally saved in JSON
            const objects = savedDesign.objects || [];
            await canvas.loadFromJSON(savedDesign);
            // Re-ensure background is the correct one for the NEW side
            await updateBackground(color, nextSide);
        }

        setSide(nextSide);
    };

    // Change T-shirt Color
    const handleColorChange = async (newColor) => {
        setColor(newColor);
        await updateBackground(newColor, side);
    };

    // Add Text
    const addText = () => {
        if (!fabricCanvas.current) return;
        const text = new fabric.IText(textInput || 'New Design', {
            left: 250,
            top: 250,
            originX: 'center',
            originY: 'center',
            fontFamily: fontFamily,
            fontSize: fontSize,
            fill: textColor,
            fontWeight: 'bold',
            cornerStyle: 'circle',
            cornerColor: '#6366f1',
            transparentCorners: false,
        });
        fabricCanvas.current.add(text);
        fabricCanvas.current.setActiveObject(text);
        fabricCanvas.current.renderAll();
        setTextInput('');
    };

    // Handle Style Changes for Active Object
    useEffect(() => {
        const active = fabricCanvas.current?.getActiveObject();
        if (active && active.type === 'i-text') {
            active.set({
                fontFamily,
                fill: textColor,
                fontSize: parseInt(fontSize)
            });
            fabricCanvas.current.renderAll();
        }
    }, [fontFamily, textColor, fontSize]);

    // Handle Image Upload
    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (f) => {
            try {
                const img = await fabric.FabricImage.fromURL(f.target.result);
                img.scaleToWidth(150);
                img.set({
                    left: 250,
                    top: 250,
                    originX: 'center',
                    originY: 'center',
                    cornerStyle: 'circle',
                });
                fabricCanvas.current.add(img);
                fabricCanvas.current.setActiveObject(img);
                fabricCanvas.current.renderAll();
            } catch (err) {
                console.error("Image upload error:", err);
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    // Design Tool: Delete Selected
    const deleteSelected = () => {
        const active = fabricCanvas.current?.getActiveObject();
        if (active) {
            fabricCanvas.current.remove(active);
            fabricCanvas.current.discardActiveObject();
            fabricCanvas.current.renderAll();
        }
    };

    // Design Tool: Clear Canvas
    const clearCanvas = () => {
        if (window.confirm("Are you sure you want to clear the design on this side?")) {
            fabricCanvas.current.getObjects().forEach(obj => {
                fabricCanvas.current.remove(obj);
            });
            fabricCanvas.current.renderAll();
        }
    };

    // Export PNG/JPG
    const downloadDesign = (format = 'png') => {
        const dataURL = fabricCanvas.current.toDataURL({
            format: format,
            quality: 1.0,
            multiplier: 2,
        });
        const link = document.createElement('a');
        link.href = dataURL;
        link.download = `slaughter-studio-${side}-design.${format}`;
        link.click();
    };

    // Send Design to Admin (Mock API)
    const sendToAdmin = async () => {
        // Save current side's design first
        const currentJSON = fabricCanvas.current.toJSON();
        const fullDesign = {
            front: side === 'front' ? currentJSON : designs.front.json,
            back: side === 'back' ? currentJSON : designs.back.json,
            color: color,
            size: selectedSize,
            quantity: quantity,
            timestamp: new Date().toISOString()
        };

        console.log("Sending Design to Admin:", fullDesign);

        try {
            const response = await fetch('/api/send-design', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(fullDesign)
            });
            
            // Note: Since this is a mock endpoint, it might 404
            if (response.ok) {
                alert("Design sent successfully!");
            } else {
                alert("Mock API request sent. Check console for design data.");
            }
        } catch (err) {
            console.error("API Error:", err);
            alert("Sent design data to console (local mock mode).");
        }
    };

    return (
        <div className="flex flex-col items-center w-full min-h-screen p-8 bg-slate-50">
            {/* Header Section */}
            <div className="w-full max-w-6xl mb-10 text-center">
                <h1 className="text-5xl font-black text-slate-900 tracking-tighter mb-2">
                    SLAUGHTER <span className="text-indigo-600">STUDIO</span>
                </h1>
                <p className="text-slate-500 font-medium text-lg italic">Premium Streetwear Design Engine</p>
                <div className="w-24 h-1.5 bg-indigo-600 mx-auto mt-4 rounded-full"></div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-center w-full max-w-6xl gap-4 p-4 mb-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
                
                {/* T-Shirt Color Selector */}
                <div className="flex items-center gap-2 pr-4 border-r border-slate-200">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Color</span>
                    <button 
                        onClick={() => handleColorChange('white')}
                        className={`w-8 h-8 rounded-full border-2 ${color === 'white' ? 'border-indigo-500 scale-110' : 'border-slate-200'} bg-white shadow-inner transition-all`}
                    />
                    <button 
                        onClick={() => handleColorChange('black')}
                        className={`w-8 h-8 rounded-full border-2 ${color === 'black' ? 'border-indigo-500 scale-110' : 'border-slate-200'} bg-black shadow-inner transition-all`}
                    />
                </div>

                {/* View Side Toggle */}
                <div className="flex items-center gap-1 p-1 pr-4 bg-slate-100 rounded-lg border-r border-white">
                    <button 
                        onClick={() => side !== 'front' && toggleSide()}
                        className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${side === 'front' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-indigo-500'}`}
                    >
                        Front
                    </button>
                    <button 
                        onClick={() => side !== 'back' && toggleSide()}
                        className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${side === 'back' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-indigo-500'}`}
                    >
                        Back
                    </button>
                </div>

                {/* Text Adder */}
                <div className="flex items-center gap-2">
                    <input 
                        type="text" 
                        placeholder="Add text..." 
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addText()}
                        className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none w-40"
                    />
                    <button onClick={addText} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors shadow-sm">
                        Add Text
                    </button>
                </div>

                {/* Text Styling (Contextual) */}
                <div className="flex items-center gap-2">
                    <select 
                        value={fontFamily}
                        onChange={(e) => setFontFamily(e.target.value)}
                        className="px-2 py-2 text-sm border border-slate-200 rounded-lg outline-none bg-white cursor-pointer"
                    >
                        {fonts.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                    <input 
                        type="number" 
                        value={fontSize}
                        onChange={(e) => setFontSize(e.target.value)}
                        className="w-16 px-2 py-2 text-sm border border-slate-200 rounded-lg outline-none"
                    />
                    <div className="relative w-10 h-10 overflow-hidden border-2 border-slate-200 rounded-lg">
                        <input 
                            type="color" 
                            value={textColor}
                            onChange={(e) => setTextColor(e.target.value)}
                            className="absolute inset-[-5px] w-[140%] h-[140%] cursor-pointer"
                        />
                    </div>
                </div>

                {/* Image Upload */}
                <div className="flex items-center pr-4 border-r border-slate-200">
                    <button 
                        onClick={() => fileInputRef.current.click()}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all hover:border-indigo-300"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
                        Upload Image
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                </div>

                {/* Clear / Delete */}
                <div className="flex items-center gap-2">
                    <button 
                        onClick={deleteSelected}
                        disabled={!hasActiveObject}
                        className="p-2.5 text-red-500 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-30 disabled:grayscale transition-all"
                        title="Delete Selected"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                    <button 
                        onClick={clearCanvas}
                        className="p-2.5 text-slate-500 bg-slate-100 rounded-lg hover:bg-slate-200 transition-all"
                        title="Clear Design"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                    </button>
                </div>
            </div>

            {/* Main Editor Area */}
            <div className="flex flex-col lg:flex-row gap-8 items-start justify-center w-full max-w-6xl">
                
                {/* Canvas Box */}
                <div className="relative p-6 bg-white border border-slate-200 rounded-3xl shadow-xl">
                    <div className="absolute top-8 left-8 z-10">
                        <span className="px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white bg-indigo-600 rounded-full">
                            {side} view
                        </span>
                    </div>
                    <div className="rounded-xl overflow-hidden bg-slate-50">
                        <canvas ref={canvasRef} />
                    </div>
                </div>

                {/* Right Panel: Actions & Summary */}
                <div className="flex flex-col gap-6 w-full lg:w-80">
                    <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
                        <h3 className="text-lg font-bold text-slate-800 mb-4">Finalize Order</h3>
                        <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                            Select your size and quantity to proceed with the order.
                        </p>

                        <div className="flex flex-col gap-4 mb-6">
                            {/* Size Selection */}
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Select Size</label>
                                <div className="flex flex-wrap gap-2">
                                    {sizes.map(size => (
                                        <button
                                            key={size}
                                            onClick={() => setSelectedSize(size)}
                                            className={`flex-1 min-w-[50px] py-2 text-xs font-bold rounded-lg border-2 transition-all ${
                                                selectedSize === size 
                                                ? 'border-indigo-600 bg-indigo-50 text-indigo-600' 
                                                : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'
                                            }`}
                                        >
                                            {size}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Quantity Selection */}
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quantity</label>
                                <div className="flex items-center gap-3 p-1 bg-slate-100 rounded-xl">
                                    <button 
                                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                        className="w-10 h-10 flex items-center justify-center bg-white rounded-lg shadow-sm text-slate-600 hover:text-indigo-600 transition-all font-bold"
                                    >
                                        -
                                    </button>
                                    <span className="flex-1 text-center font-bold text-slate-700">{quantity}</span>
                                    <button 
                                        onClick={() => setQuantity(quantity + 1)}
                                        className="w-10 h-10 flex items-center justify-center bg-white rounded-lg shadow-sm text-slate-600 hover:text-indigo-600 transition-all font-bold"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <div className="flex flex-col gap-3">
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => downloadDesign('png')}
                                    className="flex-1 bg-emerald-500 text-white font-bold py-3 rounded-xl hover:bg-emerald-600 transition-all text-sm"
                                >
                                    PNG
                                </button>
                                <button 
                                    onClick={() => downloadDesign('jpeg')}
                                    className="flex-1 bg-amber-500 text-white font-bold py-3 rounded-xl hover:bg-amber-600 transition-all text-sm"
                                >
                                    JPG
                                </button>
                            </div>
                            
                            <button 
                                onClick={sendToAdmin}
                                className="w-full bg-slate-900 text-white font-bold py-3 rounded-xl hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                            >
                                <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
                                Send to Admin
                            </button>
                        </div>
                    </div>

                    <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                        <div className="flex gap-3">
                            <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-indigo-900">Pro Tip</h4>
                                <p className="text-xs text-indigo-700 leading-normal mt-1">
                                    Switch between Front and Back using the toolbar above to design both sides of your shirt.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default DesignerCanvas;