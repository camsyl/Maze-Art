
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="bg-gray-800 text-white p-4 shadow-md text-center border-b-2 border-green-500">
      <h1 className="text-4xl font-bold tracking-wider">Maze Artisan</h1>
      <p className="text-md text-gray-400 mt-1">Craft intricate mazes from images and text.</p>
    </header>
  );
};

export default Header;
