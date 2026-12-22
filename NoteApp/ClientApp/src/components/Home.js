import React, { Component } from 'react';
import { Link } from 'react-router-dom';

export class Home extends Component {
  static displayName = Home.name;

  render() {
    return (
      <div>
        <h1>NoteApp</h1>
        <p>Create, search, and organize your notes.</p>
        <ul>
          <li>Browse and filter notes by keyword, tags, dates, and sort order on the <Link to="/note-list">Notes</Link> page.</li>
          <li>Add a new note with the <Link to="/note-form">New note</Link> form.</li>
        </ul>
        <p>
          Built with <a href='https://get.asp.net/'>ASP.NET Core</a>, MongoDB, <a href='https://facebook.github.io/react/'>React</a>, and <a href='http://getbootstrap.com/'>Bootstrap</a>.
        </p>
      </div>
    );
  }
}
