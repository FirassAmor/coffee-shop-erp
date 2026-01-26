import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';

describe('PasswordStrengthIndicator', () => {
  it('shows nothing when password is empty', () => {
    render(<PasswordStrengthIndicator password="" />);
    
    expect(screen.queryByText(/password strength/i)).not.toBeInTheDocument();
  });

  it('shows weak for short passwords', () => {
    render(<PasswordStrengthIndicator password="abc" />);
    
    expect(screen.getByText(/weak/i)).toBeInTheDocument();
  });

  it('shows medium for passwords meeting some requirements', () => {
    render(<PasswordStrengthIndicator password="Password1!" />);
    
    expect(screen.getByText(/medium/i)).toBeInTheDocument();
  });

  it('shows strong for good passwords', () => {
    render(<PasswordStrengthIndicator password="SecurePass123!" />);
    
    expect(screen.getByText(/strong/i)).toBeInTheDocument();
  });

  it('shows very strong for excellent passwords', () => {
    render(<PasswordStrengthIndicator password="VerySecureP@ssw0rd123!" />);
    
    expect(screen.getByText(/very strong/i)).toBeInTheDocument();
  });

  it('shows requirements list when not all met', () => {
    render(<PasswordStrengthIndicator password="abc" showRequirements={true} />);
    
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one uppercase/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one number/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one special character/i)).toBeInTheDocument();
  });

  it('shows all requirements met when password is valid', () => {
    render(<PasswordStrengthIndicator password="SecurePass123!" showRequirements={true} />);
    
    expect(screen.getByText(/all requirements met/i)).toBeInTheDocument();
  });

  it('hides requirements when showRequirements is false', () => {
    render(<PasswordStrengthIndicator password="abc" showRequirements={false} />);
    
    expect(screen.queryByText(/at least 8 characters/i)).not.toBeInTheDocument();
  });

  it('marks met requirements with checkmark', () => {
    render(<PasswordStrengthIndicator password="ABC" showRequirements={true} />);
    
    // Uppercase requirement should be met
    const uppercaseReq = screen.getByText(/at least one uppercase/i);
    expect(uppercaseReq.parentElement).toHaveClass('text-green-600');
  });

  it('detects common passwords', () => {
    render(<PasswordStrengthIndicator password="password123" />);
    
    expect(screen.getByText(/too common/i)).toBeInTheDocument();
  });

  it('updates when password changes', () => {
    const { rerender } = render(<PasswordStrengthIndicator password="weak" />);
    expect(screen.getByText(/weak/i)).toBeInTheDocument();

    rerender(<PasswordStrengthIndicator password="SecurePass123!" />);
    expect(screen.getByText(/strong/i)).toBeInTheDocument();
  });
});
