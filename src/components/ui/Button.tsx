import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = "relative inline-flex flex-row items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap font-semibold rounded-xl transition-all duration-200 shadow-sm active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed select-none [&>svg]:flex-shrink-0";
  
  const sizes = {
    sm: "py-1.5 px-2.5 text-xs",
    md: "py-2 px-3 sm:py-2.5 sm:px-4 text-xs sm:text-sm",
    lg: "py-3 px-5 text-sm sm:text-base"
  };

  const variants = {
    primary: "bg-primary text-white hover:bg-primary-hover shadow-indigo-100",
    secondary: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    danger: "bg-red-600 text-white hover:bg-red-700 shadow-red-100",
    outline: "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50",
    ghost: "bg-transparent hover:bg-gray-100 text-gray-700 shadow-none"
  };

  return (
    <button
      className={`${baseStyles} ${sizes[size]} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />}
      <span className="inline-flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
        {children}
      </span>
    </button>
  );
};
