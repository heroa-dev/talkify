-- CreateTable
CREATE TABLE "FavoritePost" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FavoritePost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FavoritePost_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "FavoritePost_userId_postId_key" ON "FavoritePost"("userId", "postId");

-- CreateIndex
CREATE INDEX "FavoritePost_userId_createdAt_idx" ON "FavoritePost"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "FavoritePost_postId_idx" ON "FavoritePost"("postId");
