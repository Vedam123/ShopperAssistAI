import React, { createContext, useContext, useState, useCallback } from 'react';
import { viewCart } from '../services/api';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(null);
  const [cartCount, setCartCount] = useState(0);

  const refreshCart = useCallback(async () => {
    try {
      const res = await viewCart();
      setCart(res.data);
      setCartCount(res.data.items?.length || 0);
    } catch {
      setCart(null);
      setCartCount(0);
    }
  }, []);

  return (
    <CartContext.Provider value={{ cart, cartCount, refreshCart, setCart }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
