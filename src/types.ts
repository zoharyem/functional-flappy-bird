export type { Key, State, Body };

// User input

type Key = "Space";


// State processing

type State = Readonly<{
    gameEnd: boolean;
    gamePipes: ReadonlyArray<Body>;
    birb: Body;
    exit: ReadonlyArray<Body>; // may need to abstract to a gernal body instead of just pipes
    objCount:number; // used to create an id for each object (for now just pipes)
    gravity: number;
    gameScore: number;
    passedRecentPipe: boolean;
    lives: number;
}>;

// An object in the game

type Body = Readonly<{ // assumes constant size for each game object
    id: string; 
    xPos: number; // left most x position. 
    yPos: number; // bottom most y position
    width: number;
    height: number;
    xVelocity: number;
    yVelocity: number
}>;