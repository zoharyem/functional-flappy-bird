import { Observable } from "rxjs";

export type { Key, State, Body };

// User input

type Key = "Space";

// The state type.

type State = Readonly<{
    gameEnd: boolean;
    gamePipes: ReadonlyArray<Body>;
    birb: Body;
    exit: ReadonlyArray<Body>; // may need to abstract to a gernal body instead of just pipes
    objCount: number; // used to create an id for each object (for now just pipes)
    gravity: number;
    gameScore: number;
    passedRecentPipe: boolean;
    lives: number;
}>;

// an object in the game represented by a body.
// this includes birbs and pipes.

type Body = Readonly<{
    // assumes constant size for each game object
    id: string;
    xPos: number; // left most x position.
    yPos: number; // bottom most y position
    width: number;
    height: number;
    xVelocity: number;
    yVelocity: number;
}>;
