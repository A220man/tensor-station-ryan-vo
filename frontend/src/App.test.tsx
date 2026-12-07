/// <reference types="vitest/globals" />
/// <reference types="@testing-library/jest-dom" />
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders learn-react link', () => {
    render(<App />)
    const linkElement = screen.getByRole('link', { name: /learn react/ })
    expect(linkElement).toBeInTheDocument()
  })
})
